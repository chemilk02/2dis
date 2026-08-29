# API 명세서 — `server-adapter`

`indexer`는 CLI/배치 잡이라 별도 API가 없으며, 아래는 모두 `server-adapter`가 노출하는 HTTP API다. 프레임워크 무관 핸들러로 제공되며, 인증/사용자 식별(`userId` 추출)은 호스트 애플리케이션의 미들웨어에서 주입한다고 가정한다.

공통 사항:
- 모든 응답은 JSON.
- 에러 응답 포맷: `{ "error": { "code": string, "message": string } }`
- 좌표 단위는 UMAP 투영 결과 그대로의 임의 실수 평면 좌표(x, y)이며 지리 좌표가 아니다.

---

## 1. `GET /api/posts/tile`

뷰포트 bounding box 내의 게시글을 조회한다. 가로/세로 양방향 무한 스크롤의 핵심 API.

### Query Parameters

| 이름 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `minX` | number | Y | 조회 영역 좌측 경계 |
| `maxX` | number | Y | 조회 영역 우측 경계 |
| `minY` | number | Y | 조회 영역 하단 경계 |
| `maxY` | number | Y | 조회 영역 상단 경계 |
| `limit` | number | N | 최대 반환 개수 (기본값 200, 상한 1000) |

### Response 200

```json
{
  "posts": [
    {
      "id": "post_123",
      "x": 12.4,
      "y": -3.8,
      "title": "게시글 제목",
      "thumbnailUrl": "https://...",
      "positionVersion": 7
    }
  ],
  "truncated": false
}
```

- `truncated: true`인 경우 해당 영역에 `limit`보다 많은 게시글이 존재함을 의미하며, 클라이언트는 더 좁은 sub-box로 재조회해야 한다.

### 에러

| 코드 | 상황 |
|---|---|
| `INVALID_BOUNDS` | minX > maxX 등 범위 값이 잘못된 경우 |

---

## 2. `GET /api/viewport/initial`

사용자의 체류시간 기반 선호도 분포에서 게시글을 확률적으로 샘플링해 초기 뷰포트 중심 좌표를 반환한다.

### Query Parameters

| 이름 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `userId` | string | N | 없으면 Cold Start 처리 |
| `temperature` | number | N | 확률분포 편중도 조절 (기본값 1.0, 낮을수록 상위 체류시간 게시글에 쏠림) |

### Response 200

```json
{
  "x": 8.1,
  "y": 4.2,
  "sourcePostId": "post_456",
  "basis": "dwell_sampling"
}
```

- `basis`: `"dwell_sampling"` (체류시간 기반 샘플링 성공) | `"cold_start"` (기록 없어 전체 분포에서 대체 샘플링)

---

## 3. `POST /api/events/dwell`

클라이언트가 측정한 게시글 노출 시간을 배치로 전송한다.

### Request Body

```json
{
  "userId": "user_789",
  "sessionId": "sess_abc",
  "events": [
    { "postId": "post_123", "dwellMs": 4200, "viewedAt": "2026-08-29T10:00:00Z" },
    { "postId": "post_456", "dwellMs": 1500, "viewedAt": "2026-08-29T10:00:05Z" }
  ]
}
```

- `dwellMs`가 최소 유효 시간(서버 설정값, 기본 300ms) 미만인 이벤트는 서버에서 무시된다.

### Response 202

```json
{ "accepted": 2, "rejected": 0 }
```

---

## 4. `GET /api/embedding-config`

현재 활성화된 임베딩 설정을 조회한다 (관리/디버깅용).

### Response 200

```json
{
  "configVersion": 3,
  "mode": "custom",
  "modelId": "cohere-embed-v4",
  "mergeStrategy": "weighted_vector_average",
  "columns": [
    { "name": "title", "weight": 0.3 },
    { "name": "content", "weight": 0.7 }
  ]
}
```

- Standard Mode인 경우 `modelId: "kure-v1"`, `mergeStrategy: "none"`, `columns`는 단일 원소 배열로 반환.

---

## 5. `PUT /api/embedding-config`

임베딩 설정을 변경한다. Custom Mode 전환 및 컬럼/모델/가중치 지정에 사용. 호출 시 새 `configVersion`이 발급되고, `indexer`가 다음 배치 실행 시 전체 재투영이 필요함을 인지한다.

### Request Body — Standard Mode

```json
{
  "mode": "standard",
  "column": "content"
}
```

### Request Body — Custom Mode

```json
{
  "mode": "custom",
  "modelId": "cohere-embed-v4",
  "mergeStrategy": "weighted_vector_average",
  "columns": [
    { "name": "title", "weight": 0.3 },
    { "name": "content", "weight": 0.7 },
    { "name": "tags", "weight": 0.2 }
  ]
}
```

- `mergeStrategy: "concat_text"` 사용 시 `columns[].weight`는 무시된다 (텍스트 이어붙이기 후 단일 임베딩이므로 가중치 개념 없음).

### Response 200

```json
{ "configVersion": 4, "requiresReindex": true }
```

### 에러

| 코드 | 상황 |
|---|---|
| `UNKNOWN_MODEL` | 등록되지 않은 `modelId` |
| `UNKNOWN_COLUMN` | 존재하지 않는 DB 컬럼명 지정 |
| `INVALID_WEIGHTS` | 가중치 합이 0 이하 등 유효하지 않은 값 |

---

## 6. `POST /api/admin/reindex`

`indexer` 배치 잡을 수동으로 트리거한다 (기본은 크론에 의해 자동 실행되므로 선택적 기능).

### Response 202

```json
{ "jobId": "job_20260829_01", "status": "queued" }
```

---

## 7. `GET /api/health`

### Response 200

```json
{ "status": "ok", "activeConfigVersion": 4 }
```
