import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import type { Viewport } from "../types";

export interface UseGridNavigationOptions {
  /** 그리드 한 칸의 화면 픽셀 크기. 고정값이며 이 훅에는 줌 개념이 없다. */
  cellPixelSize: number;
  initialCell?: { col: number; row: number };
}

const WHEEL_COOLDOWN_MS = 300;
const DRAG_THRESHOLD_PX = 40;

/**
 * coord type 전용: 연속 팬/줌 대신, 휠 한 번·드래그 한 번마다 정확히 그리드 셀 1개씩만
 * 이동하는 페이지네이션형 네비게이션을 제공한다. 그리드는 denseGrid.ts가 만든 정수 인덱스
 * 공간이므로(임베딩 좌표 스케일과 무관), 카메라 위치도 정수 (col, row)로 다룬다.
 * - 휠: 트랙패드가 짧은 시간에 여러 wheel 이벤트를 쏟아내므로, 한 번 이동한 뒤 쿨다운
 *   동안 추가 입력을 무시해 "한 번 스크롤 = 한 칸 이동"이 되게 한다.
 * - 드래그: 임계값을 넘는 순간 방향에 맞춰 딱 1칸만 이동하고, 포인터를 뗄 때까지 더는 반응하지 않는다.
 */
export function useGridNavigation(containerRef: RefObject<HTMLElement>, options: UseGridNavigationOptions) {
  const { cellPixelSize } = options;

  const [cell, setCell] = useState(options.initialCell ?? { col: 0, row: 0 });
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setSize((s) => (s.width === width && s.height === height ? s : { width, height }));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [containerRef]);

  const moveBy = useCallback((deltaCol: number, deltaRow: number) => {
    setCell((c) => ({ col: c.col + deltaCol, row: c.row + deltaRow }));
  }, []);

  const jumpTo = useCallback((col: number, row: number) => {
    setCell({ col, row });
  }, []);

  const wheelLockedRef = useRef(false);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      e.preventDefault();
      if (wheelLockedRef.current) return;
      wheelLockedRef.current = true;
      setTimeout(() => {
        wheelLockedRef.current = false;
      }, WHEEL_COOLDOWN_MS);

      if (Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
        moveBy(0, e.deltaY > 0 ? 1 : -1);
      } else {
        moveBy(e.deltaX > 0 ? 1 : -1, 0);
      }
    };
    el.addEventListener("wheel", handler, { passive: false });
    return () => el.removeEventListener("wheel", handler);
  }, [containerRef, moveBy]);

  const dragRef = useRef<{ x: number; y: number; consumed: boolean } | null>(null);

  const onPointerDown = useCallback((e: ReactPointerEvent) => {
    dragRef.current = { x: e.clientX, y: e.clientY, consumed: false };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  }, []);

  const onPointerMove = useCallback(
    (e: ReactPointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.consumed) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.abs(dx) < DRAG_THRESHOLD_PX && Math.abs(dy) < DRAG_THRESHOLD_PX) return;

      drag.consumed = true;
      if (Math.abs(dx) >= Math.abs(dy)) {
        moveBy(dx > 0 ? -1 : 1, 0);
      } else {
        moveBy(0, dy > 0 ? -1 : 1);
      }
    },
    [moveBy]
  );

  const onPointerUp = useCallback(() => {
    dragRef.current = null;
  }, []);

  const viewport: Viewport = {
    centerX: cell.col,
    centerY: cell.row,
    pixelsPerUnit: cellPixelSize,
    width: size.width,
    height: size.height,
  };

  return { viewport, cell, moveBy, jumpTo, onPointerDown, onPointerMove, onPointerUp };
}
