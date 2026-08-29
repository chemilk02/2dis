import { useEffect, useMemo, useRef, useState } from "react";
import type { Post } from "@chemilk02/shared";
import type { InfiniteCanvas2DProps } from "./types";
import type { PositionedPost } from "./layout/overlapAvoidance";
import { useGridNavigation } from "./hooks/useGridNavigation";
import { useDwellTracking } from "./hooks/useDwellTracking";
import { assignDenseGrid } from "./layout/denseGrid";
import { PostCardsLayer } from "./PostCardsLayer";

const DEFAULT_CELL_PIXEL_SIZE = 220;
/** 임베딩 좌표 스케일과 무관하게 "사실상 전체 범위"를 한 번에 요청하기 위한 여유 마진. */
const FETCH_MARGIN = 1e7;

/**
 * coord type: 게시글을 겹치지 않고 빈 칸도 없는 균등 그리드(denseGrid.ts)에 배치하고,
 * 휠/드래그 한 번에 정확히 셀 1개씩만 이동한다(연속 팬/줌 없음).
 *
 * web type과 달리 타일 단위로 점진적 로드를 하지 않는다 — 빈틈없는 그리드는 전체 포스트
 * 집합에 대해 다시 계산해야 하는데, 스크롤 중 타일이 새로 로드될 때마다 전역 재배치가
 * 일어나면 이미 보고 있던 카드들까지 자리를 옮기는 부자연스러운 리플로우가 생긴다. 대신
 * 넉넉한 bounding box로 한 번에 모두 가져와 한 번만 배치한다.
 */
export function CoordCanvas({
  initialViewport,
  fetchTile,
  userId,
  sessionId,
  onDwellBatch,
  renderCard,
  coordCellPixelSize = DEFAULT_CELL_PIXEL_SIZE,
  className,
}: InfiniteCanvas2DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [centered, setCentered] = useState(false);

  useEffect(() => {
    fetchTile({
      minX: initialViewport.x - FETCH_MARGIN,
      maxX: initialViewport.x + FETCH_MARGIN,
      minY: initialViewport.y - FETCH_MARGIN,
      maxY: initialViewport.y + FETCH_MARGIN,
    })
      .then((result) => setPosts(result.posts))
      .catch((err) => console.error("[react-canvas] coord type initial fetch failed:", err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const gridById = useMemo(() => {
    const assignments = assignDenseGrid(posts);
    return new Map(assignments.map((a) => [a.id, a]));
  }, [posts]);

  const positioned: PositionedPost[] = useMemo(() => {
    const result: PositionedPost[] = [];
    for (const post of posts) {
      const cell = gridById.get(post.id);
      if (cell) result.push({ ...post, layoutX: cell.col, layoutY: cell.row });
    }
    return result;
  }, [posts, gridById]);

  const { viewport, jumpTo, onPointerDown, onPointerMove, onPointerUp } = useGridNavigation(containerRef, {
    cellPixelSize: coordCellPixelSize,
  });

  // FR-4.3: 서버가 추천한 초기 좌표에 가장 가까운 게시글의 그리드 셀로 최초 1회 카메라를 옮긴다.
  useEffect(() => {
    if (centered || posts.length === 0) return;
    let nearest: Post | null = null;
    let nearestDist = Infinity;
    for (const post of posts) {
      const dist = (post.x - initialViewport.x) ** 2 + (post.y - initialViewport.y) ** 2;
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = post;
      }
    }
    const cell = nearest ? gridById.get(nearest.id) : undefined;
    if (cell) jumpTo(cell.col, cell.row);
    setCentered(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posts, gridById, centered]);

  const { observe } = useDwellTracking({ userId, sessionId, onFlush: onDwellBatch });

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        position: "relative",
        overflow: "hidden",
        width: "100%",
        height: "100%",
        touchAction: "none",
        cursor: "grab",
        userSelect: "none",
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <PostCardsLayer posts={positioned} viewport={viewport} renderCard={renderCard} observe={observe} />
    </div>
  );
}
