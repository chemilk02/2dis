import { useMemo, useRef } from "react";
import type { InfiniteCanvas2DProps } from "./types";
import { useViewport, useWheelZoom } from "./hooks/useViewport";
import { useTileFetcher } from "./hooks/useTileFetcher";
import { useDwellTracking } from "./hooks/useDwellTracking";
import { avoidOverlap } from "./layout/overlapAvoidance";
import { PostCardsLayer } from "./PostCardsLayer";

const DEFAULT_MIN_SPACING = 6;

/** web type: 좌표 그대로 자유 팬(드래그)/줌(휠). 01-functional-spec.md FR-5의 원래 구현. */
export function WebCanvas({
  initialViewport,
  fetchTile,
  userId,
  sessionId,
  onDwellBatch,
  renderCard,
  tileWorldSize,
  minCardSpacing = DEFAULT_MIN_SPACING,
  className,
}: InfiniteCanvas2DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { viewport, panBy, zoomBy } = useViewport(containerRef, { initialCenter: initialViewport });
  useWheelZoom(containerRef, zoomBy);

  const { posts } = useTileFetcher({ viewport, fetchTile, tileWorldSize });
  const { observe } = useDwellTracking({ userId, sessionId, onFlush: onDwellBatch });

  const positioned = useMemo(() => avoidOverlap(posts, minCardSpacing), [posts, minCardSpacing]);

  const dragOrigin = useRef<{ x: number; y: number } | null>(null);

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
      onPointerDown={(e) => {
        dragOrigin.current = { x: e.clientX, y: e.clientY };
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!dragOrigin.current) return;
        const dx = e.clientX - dragOrigin.current.x;
        const dy = e.clientY - dragOrigin.current.y;
        dragOrigin.current = { x: e.clientX, y: e.clientY };
        panBy(dx, dy);
      }}
      onPointerUp={() => {
        dragOrigin.current = null;
      }}
      onPointerCancel={() => {
        dragOrigin.current = null;
      }}
    >
      <PostCardsLayer posts={positioned} viewport={viewport} renderCard={renderCard} observe={observe} />
    </div>
  );
}
