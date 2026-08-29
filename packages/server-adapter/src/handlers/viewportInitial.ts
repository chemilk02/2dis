import type { Pool, RowDataPacket } from "mysql2/promise";
import type { InitialViewportResponse } from "@chemilk02/shared";
import { sampleByAffinity } from "../sampling/affinitySampler";

interface AffinityRow extends RowDataPacket {
  post_id: string;
  decayed_score: number;
}

interface PositionRow extends RowDataPacket {
  x: number;
  y: number;
}

interface ColdStartRow extends RowDataPacket {
  id: string;
  x: number;
  y: number;
}

const AFFINITY_CANDIDATE_LIMIT = 50;
const COLD_START_CANDIDATE_POOL = 50;

/**
 * FR-4.2/FR-4.3/FR-4.4: 사용자의 체류시간 선호도 상위 후보에서 확률적으로 게시글을 뽑아
 * 그 좌표를 초기 뷰포트 중심으로 반환한다. 기록이 없으면 전체 게시글 균등 샘플링으로 대체한다.
 */
export async function getInitialViewport(
  pool: Pool,
  userId: string | null,
  temperature = 1.0,
  additionalWhere?: string
): Promise<InitialViewportResponse> {
  if (userId) {
    const [affinityRows] = await pool.query<AffinityRow[]>(
      `SELECT post_id, decayed_score FROM user_post_affinity
       WHERE user_id = ? ORDER BY decayed_score DESC LIMIT ?`,
      [userId, AFFINITY_CANDIDATE_LIMIT]
    );

    if (affinityRows.length > 0) {
      const sourcePostId = sampleByAffinity(
        affinityRows.map((r) => ({ postId: String(r.post_id), score: r.decayed_score })),
        temperature
      );
      if (sourcePostId) {
        const position = await fetchPostPosition(pool, sourcePostId);
        if (position) {
          return { ...position, sourcePostId, basis: "dwell_sampling" };
        }
      }
    }
  }

  return coldStartViewport(pool, additionalWhere);
}

async function fetchPostPosition(pool: Pool, postId: string): Promise<{ x: number; y: number } | null> {
  const [rows] = await pool.query<PositionRow[]>(
    `SELECT ST_X(post_position) AS x, ST_Y(post_position) AS y FROM posts WHERE id = ?`,
    [postId]
  );
  return rows[0] ? { x: rows[0].x, y: rows[0].y } : null;
}

async function coldStartViewport(pool: Pool, additionalWhere?: string): Promise<InitialViewportResponse> {
  const whereClause = additionalWhere
    ? `position_version IS NOT NULL AND (${additionalWhere})`
    : `position_version IS NOT NULL`;
  const [rows] = await pool.query<ColdStartRow[]>(
    `SELECT id, ST_X(post_position) AS x, ST_Y(post_position) AS y FROM posts
     WHERE ${whereClause} ORDER BY RAND() LIMIT ?`,
    [COLD_START_CANDIDATE_POOL]
  );
  if (rows.length === 0) return { x: 0, y: 0, sourcePostId: null, basis: "cold_start" };

  const pick = rows[Math.floor(Math.random() * rows.length)];
  return { x: pick.x, y: pick.y, sourcePostId: String(pick.id), basis: "cold_start" };
}
