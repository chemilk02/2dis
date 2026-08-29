# 데이터베이스 요구서 — MySQL/MariaDB

대상 DB: MySQL 5.7+ / MariaDB (InnoDB, `SPATIAL INDEX` 지원 버전 기준). 기존 `posts` 테이블은 사용자 서비스에 이미 존재한다고 가정하고, 이 기능을 위해 필요한 **추가 컬럼과 신규 테이블**만 정의한다.

## 1. 기존 `posts` 테이블 확장

| 컬럼명 | 타입 | NULL | 설명 |
|---|---|---|---|
| `post_position` | `POINT` (SRID 0) | NOT NULL | UMAP 투영 결과 (x, y). 평면 좌표이므로 지리 SRID 아님 |
| `position_version` | `INT` | NOT NULL | 좌표를 계산한 `embedding_config.config_version` |
| `content_hash` | `CHAR(64)` | NOT NULL | 임베딩 대상 컬럼 값들의 SHA-256. 변경 감지용 |
| `embedded_at` | `DATETIME` | NULL | 마지막 임베딩/투영 처리 시각 |

### 인덱스

```sql
ALTER TABLE posts
  ADD SPATIAL INDEX idx_post_position (post_position);
```

- `SPATIAL INDEX`는 NOT NULL 컬럼에만 생성 가능 (MySQL 제약) → 좌표 미확정 게시글은 이 테이블에 노출하지 않거나, 임시 좌표(예: 원점 근처 랜덤값)를 부여한 뒤 재인덱싱 시 갱신하는 정책이 필요.
- bounding box 조회는 `MBRContains`를 사용:

```sql
SELECT id, ST_X(post_position) AS x, ST_Y(post_position) AS y, title
FROM posts
WHERE MBRContains(
  ST_GeomFromText(CONCAT('POLYGON((',
    :minX,' ',:minY,',', :maxX,' ',:minY,',',
    :maxX,' ',:maxY,',', :minX,' ',:maxY,',',
    :minX,' ',:minY,'))')),
  post_position
)
LIMIT :limit;
```

## 2. `embedding_config` — 임베딩 설정 (Standard/Custom)

```sql
CREATE TABLE embedding_config (
  config_version   INT PRIMARY KEY AUTO_INCREMENT,
  mode             ENUM('standard', 'custom') NOT NULL,
  model_id         VARCHAR(100) NOT NULL,
  merge_strategy   ENUM('none', 'concat_text', 'weighted_vector_average') NOT NULL DEFAULT 'none',
  is_active        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

- 항상 `is_active = TRUE`인 행은 최대 1개여야 한다. MySQL은 부분 유니크 인덱스를 지원하지 않으므로 애플리케이션 레벨(트랜잭션 내 기존 활성 행 비활성화 후 신규 삽입)에서 보장한다.
- Standard Mode 기본값: `mode='standard'`, `model_id='kure-v1'`, `merge_strategy='none'`.
  - `kure-v1`은 자체 호스팅 오픈소스 모델(ONNX)로, 외부 API 키 없이 `indexer` 프로세스 내에서 로컬 추론으로 실행된다. Custom Mode에서 Cohere/Gemini/OpenAI 등 외부 API provider로 교체 시에만 API 키 설정이 필요하다.

## 3. `embedding_config_columns` — Custom Mode 다중 컬럼 매핑

```sql
CREATE TABLE embedding_config_columns (
  id            BIGINT PRIMARY KEY AUTO_INCREMENT,
  config_version INT NOT NULL,
  column_name   VARCHAR(100) NOT NULL,
  weight        DECIMAL(5,4) NOT NULL DEFAULT 1.0,
  order_index   INT NOT NULL DEFAULT 0,
  FOREIGN KEY (config_version) REFERENCES embedding_config(config_version)
);
```

- Standard Mode에서도 이 테이블에 컬럼 1행(가중치 1.0)을 기록해 조회 로직을 통일한다.
- `merge_strategy = 'concat_text'`인 경우 `weight`는 무시(항상 1.0으로 기록)하고 `order_index` 순서대로 텍스트를 이어붙인다.
- `merge_strategy = 'weighted_vector_average'`인 경우 각 컬럼을 개별 임베딩한 뒤 `weight`로 가중평균한다. 가중치 합이 1이 아니면 인덱서가 정규화한다.

## 4. `dwell_events` — 원본 체류시간 로그 (append-only)

```sql
CREATE TABLE dwell_events (
  id           BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id      VARCHAR(64) NOT NULL,
  post_id      BIGINT NOT NULL,
  session_id   VARCHAR(64) NOT NULL,
  dwell_ms     INT NOT NULL,
  viewed_at    DATETIME NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_viewed (user_id, viewed_at),
  INDEX idx_post (post_id)
);
```

- `dwell_ms < 300` (최소 유효 체류시간, 설정 가능)인 이벤트는 API 계층에서 필터링 후 저장하지 않는다.
- 원본 로그이므로 용량 관리 필요: 예) 90일 경과 데이터는 `user_post_affinity`에 이미 반영된 이후 주기적으로 삭제(파티셔닝 또는 배치 삭제 잡).

## 5. `user_post_affinity` — 사용자별 게시글 선호도 집계 (초기 위치 산정용)

```sql
CREATE TABLE user_post_affinity (
  user_id        VARCHAR(64) NOT NULL,
  post_id        BIGINT NOT NULL,
  total_dwell_ms BIGINT NOT NULL DEFAULT 0,
  decayed_score  DOUBLE NOT NULL DEFAULT 0,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, post_id),
  INDEX idx_user_score (user_id, decayed_score DESC)
);
```

- `decayed_score`는 `dwell_events` 반영 시마다(또는 주기 배치로) 시간 감쇠를 적용해 갱신하는 값으로, `GET /api/viewport/initial`에서 사용자별 확률분포(softmax 등)를 만드는 입력이 된다.
- `idx_user_score`로 상위 N개 후보를 빠르게 추출한 뒤 애플리케이션에서 확률적 샘플링을 수행한다.

## 6. `indexing_job_log` — 인덱서 실행 이력 (운영/디버깅용)

```sql
CREATE TABLE indexing_job_log (
  id              BIGINT PRIMARY KEY AUTO_INCREMENT,
  config_version  INT NOT NULL,
  started_at      DATETIME NOT NULL,
  finished_at     DATETIME NULL,
  status          ENUM('running', 'success', 'failed') NOT NULL,
  processed_count INT NOT NULL DEFAULT 0,
  failed_count    INT NOT NULL DEFAULT 0
);
```

## 7. 마이그레이션/운영 참고사항

- `posts` 테이블에 `post_position`을 NOT NULL로 추가하려면, 기존 게시글에 대해 최초 전체 배치(초기 임베딩+투영)를 먼저 실행해 값을 채운 뒤 컬럼 제약을 적용해야 한다.
- 임베딩 설정(`embedding_config`) 변경으로 `config_version`이 바뀌면, `posts.position_version`이 최신 버전보다 낮은 게시글을 재투영 대상으로 표시해 `indexer`가 순차 처리한다.
- `dwell_events`는 트래픽에 비례해 빠르게 증가하므로 `viewed_at` 기준 월별 파티셔닝을 권장한다.
