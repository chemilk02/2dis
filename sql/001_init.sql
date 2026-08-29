-- 03-db-requirements.md 전체를 실행 가능한 형태로 옮긴 초기 마이그레이션.
-- 기존 posts 테이블이 있다는 전제 하에 컬럼을 추가한다.
-- 주의: post_position은 NOT NULL + SPATIAL INDEX가 필요하므로, 기존 게시글이 있다면
-- 먼저 전체 배치(indexer)로 좌표를 채운 뒤 아래 ALTER를 적용해야 한다 (7절 참고).

ALTER TABLE posts
  ADD COLUMN post_position POINT NOT NULL SRID 0,
  ADD COLUMN position_version INT NOT NULL DEFAULT 0,
  ADD COLUMN content_hash CHAR(64) NOT NULL DEFAULT '',
  ADD COLUMN embedded_at DATETIME NULL,
  ADD SPATIAL INDEX idx_post_position (post_position);

CREATE TABLE embedding_config (
  config_version   INT PRIMARY KEY AUTO_INCREMENT,
  mode             ENUM('standard', 'custom') NOT NULL,
  model_id         VARCHAR(100) NOT NULL,
  merge_strategy   ENUM('none', 'concat_text', 'weighted_vector_average') NOT NULL DEFAULT 'none',
  is_active        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE embedding_config_columns (
  id             BIGINT PRIMARY KEY AUTO_INCREMENT,
  config_version INT NOT NULL,
  column_name    VARCHAR(100) NOT NULL,
  weight         DECIMAL(5,4) NOT NULL DEFAULT 1.0,
  order_index    INT NOT NULL DEFAULT 0,
  FOREIGN KEY (config_version) REFERENCES embedding_config(config_version)
);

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

CREATE TABLE user_post_affinity (
  user_id        VARCHAR(64) NOT NULL,
  post_id        BIGINT NOT NULL,
  total_dwell_ms BIGINT NOT NULL DEFAULT 0,
  decayed_score  DOUBLE NOT NULL DEFAULT 0,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, post_id),
  INDEX idx_user_score (user_id, decayed_score DESC)
);

CREATE TABLE indexing_job_log (
  id              BIGINT PRIMARY KEY AUTO_INCREMENT,
  config_version  INT NOT NULL,
  started_at      DATETIME NOT NULL,
  finished_at     DATETIME NULL,
  status          ENUM('running', 'success', 'failed') NOT NULL,
  processed_count INT NOT NULL DEFAULT 0,
  failed_count    INT NOT NULL DEFAULT 0
);

-- Standard Mode 기본값 (01-functional-spec.md FR-1.1): kure-v1 자체 호스팅, 단일 컬럼 content
INSERT INTO embedding_config (mode, model_id, merge_strategy, is_active)
VALUES ('standard', 'kure-v1', 'none', TRUE);

INSERT INTO embedding_config_columns (config_version, column_name, weight, order_index)
VALUES (LAST_INSERT_ID(), 'content', 1.0, 0);
