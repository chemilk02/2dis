import type { Pool } from "mysql2/promise";
import type { DwellEvent, DwellEventBatch } from "@chemilk02/shared";

const MIN_VALID_DWELL_MS = 300;
const DECAY_HALF_LIFE_SECONDS = 60 * 60 * 24 * 14; // 14일 (03-db-requirements.md 5절)

export interface DwellIngestResult {
  accepted: number;
  rejected: number;
}

/** FR-4.1: 최소 유효 체류시간 미만 이벤트는 노이즈로 간주해 걸러낸다. */
export function filterValidDwellEvents(events: DwellEvent[]): {
  valid: DwellEvent[];
  rejectedCount: number;
} {
  const valid = events.filter((e) => e.dwellMs >= MIN_VALID_DWELL_MS);
  return { valid, rejectedCount: events.length - valid.length };
}

/** FR-4.1/FR-4.2: 체류시간 이벤트를 원본 로그로 적재하고, 사용자별 선호도 점수를 갱신한다. */
export async function ingestDwellEvents(pool: Pool, batch: DwellEventBatch): Promise<DwellIngestResult> {
  const { valid, rejectedCount } = filterValidDwellEvents(batch.events);
  if (valid.length === 0) return { accepted: 0, rejected: rejectedCount };

  // mysql2는 DATETIME 컬럼에 Date 객체를 바인딩하면 로컬 포맷으로 직렬화해준다.
  // e.viewedAt(ISO 8601 문자열, 예: "2026-08-29T14:28:18.428Z")을 그대로 넘기면
  // MySQL이 'T'/'Z'가 섞인 포맷을 거부한다 (ER_TRUNCATED_WRONG_VALUE).
  const values = valid.map((e) => [batch.userId, e.postId, batch.sessionId, e.dwellMs, new Date(e.viewedAt)]);
  await pool.query(
    `INSERT INTO dwell_events (user_id, post_id, session_id, dwell_ms, viewed_at) VALUES ?`,
    [values]
  );

  for (const event of valid) {
    await upsertAffinity(pool, batch.userId, event);
  }

  return { accepted: valid.length, rejected: rejectedCount };
}

/**
 * 03-db-requirements.md 5절: decayed_score를 마지막 갱신 시점 기준 지수 감쇠시킨 뒤
 * 새 체류시간을 더한다. MySQL의 POW/TIMESTAMPDIFF로 감쇠를 직접 계산한다.
 */
async function upsertAffinity(pool: Pool, userId: string, event: DwellEvent): Promise<void> {
  await pool.query(
    `INSERT INTO user_post_affinity (user_id, post_id, total_dwell_ms, decayed_score, updated_at)
     VALUES (?, ?, ?, ?, NOW())
     ON DUPLICATE KEY UPDATE
       total_dwell_ms = total_dwell_ms + VALUES(total_dwell_ms),
       decayed_score = decayed_score * POW(0.5, TIMESTAMPDIFF(SECOND, updated_at, NOW()) / ?) + VALUES(decayed_score),
       updated_at = NOW()`,
    [userId, event.postId, event.dwellMs, event.dwellMs, DECAY_HALF_LIFE_SECONDS]
  );
}
