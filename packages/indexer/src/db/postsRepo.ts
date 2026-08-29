import type { Pool, RowDataPacket } from "mysql2/promise";
import type { EmbeddingConfig } from "@chemilk02/shared";

export interface CandidateRow extends RowDataPacket {
  id: string;
  content_hash: string | null;
  [column: string]: unknown;
}

/**
 * FR-2.1: position_version이 활성 config보다 낮은(=아직 이 설정으로 임베딩되지 않은) 게시글을
 * 재임베딩 후보로 조회한다. content_hash 자체 비교는 애플리케이션 코드(hashing.ts)에서 수행한다.
 *
 * additionalWhere: 배포마다 다른 "공개 게시글" 정의(예: status/visibility)를 반영하기 위한
 * 훅. 값을 그대로 AND 절에 이어붙이므로 반드시 상수/서버 설정값만 넘기고 사용자 입력을 넣지 않는다.
 */
export async function fetchCandidateRows(
  pool: Pool,
  config: EmbeddingConfig,
  limit = 500,
  additionalWhere?: string
): Promise<CandidateRow[]> {
  const columnNames = config.columns.map((c) => c.name);
  const selectList = ["id", ...columnNames, "content_hash"]
    .map((c) => `\`${c}\``)
    .join(", ");
  const whereClause = additionalWhere
    ? `(position_version < ? OR position_version IS NULL) AND (${additionalWhere})`
    : `position_version < ? OR position_version IS NULL`;
  const [rows] = await pool.query<CandidateRow[]>(
    `SELECT ${selectList} FROM posts WHERE ${whereClause} LIMIT ?`,
    [config.configVersion, limit]
  );
  return rows;
}

/** 새로 임베딩/투영된 게시글의 좌표·해시·버전을 반영한다 (03-db-requirements.md 1절). */
export async function upsertPostPosition(
  pool: Pool,
  postId: string,
  x: number,
  y: number,
  positionVersion: number,
  contentHash: string
): Promise<void> {
  await pool.query(
    `UPDATE posts
     SET post_position = ST_SRID(POINT(?, ?), 0),
         position_version = ?,
         content_hash = ?,
         embedded_at = NOW()
     WHERE id = ?`,
    [x, y, positionVersion, contentHash, postId]
  );
}

/** FR-2.3 주기 재학습(전체 refit) 시 좌표만 갱신하고 content_hash/embedded_at은 건드리지 않는다. */
export async function updatePositionOnly(
  pool: Pool,
  postId: string,
  x: number,
  y: number
): Promise<void> {
  await pool.query(
    `UPDATE posts SET post_position = ST_SRID(POINT(?, ?), 0) WHERE id = ?`,
    [x, y, postId]
  );
}
