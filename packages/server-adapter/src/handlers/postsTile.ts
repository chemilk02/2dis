import type { Pool, RowDataPacket } from "mysql2/promise";
import type { BoundingBox, Post, PostsTileResponse } from "@chemilk02/shared";
import { assertValidBounds, boundingBoxToPolygonWkt } from "../bbox";

const DEFAULT_LIMIT = 200;
const MAX_LIMIT = 1000;

interface PostRow extends RowDataPacket {
  id: string;
  x: number;
  y: number;
  title: string;
  thumbnail_url: string | null;
  position_version: number;
}

/**
 * FR-3.1/FR-3.2: bounding box 내 게시글을 SPATIAL INDEX 기반 MBRContains로 조회한다.
 * 상한(limit)을 초과하는 결과가 있으면 truncated=true를 반환해 클라이언트가 더 좁은 영역으로
 * 재조회하도록 신호를 준다.
 */
export async function getPostsTile(
  pool: Pool,
  box: BoundingBox,
  limit = DEFAULT_LIMIT,
  additionalWhere?: string,
  thumbnailColumn = "thumbnail_url"
): Promise<PostsTileResponse> {
  assertValidBounds(box);
  const cappedLimit = Math.min(Math.max(1, limit), MAX_LIMIT);
  const polygon = boundingBoxToPolygonWkt(box);
  const whereClause = additionalWhere
    ? `MBRContains(ST_GeomFromText(?), post_position) AND (${additionalWhere})`
    : `MBRContains(ST_GeomFromText(?), post_position)`;

  const [rows] = await pool.query<PostRow[]>(
    `SELECT id, ST_X(post_position) AS x, ST_Y(post_position) AS y, title, \`${thumbnailColumn}\` AS thumbnail_url, position_version
     FROM posts
     WHERE ${whereClause}
     LIMIT ?`,
    [polygon, cappedLimit + 1]
  );

  const truncated = rows.length > cappedLimit;
  const posts: Post[] = rows.slice(0, cappedLimit).map((row) => ({
    id: String(row.id),
    x: row.x,
    y: row.y,
    title: row.title,
    thumbnailUrl: row.thumbnail_url ?? undefined,
    positionVersion: row.position_version,
  }));

  return { posts, truncated };
}
