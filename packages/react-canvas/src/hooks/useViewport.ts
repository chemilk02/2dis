import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { Viewport } from "../types";

const MIN_PIXELS_PER_UNIT = 4;
const MAX_PIXELS_PER_UNIT = 400;

export interface UseViewportOptions {
  initialCenter: { x: number; y: number };
  initialPixelsPerUnit?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** FR-5.1: 서버가 내려준 초기 좌표를 뷰포트 중심으로 삼고, 컨테이너 크기 변화를 추적한다. */
export function useViewport(containerRef: RefObject<HTMLElement>, options: UseViewportOptions) {
  const [viewport, setViewport] = useState<Viewport>({
    centerX: options.initialCenter.x,
    centerY: options.initialCenter.y,
    pixelsPerUnit: options.initialPixelsPerUnit ?? 40,
    width: 0,
    height: 0,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setViewport((v) => (v.width === width && v.height === height ? v : { ...v, width, height }));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [containerRef]);

  const panBy = useCallback((deltaScreenX: number, deltaScreenY: number) => {
    setViewport((v) => ({
      ...v,
      centerX: v.centerX - deltaScreenX / v.pixelsPerUnit,
      centerY: v.centerY - deltaScreenY / v.pixelsPerUnit,
    }));
  }, []);

  const zoomBy = useCallback((factor: number) => {
    setViewport((v) => ({
      ...v,
      pixelsPerUnit: clamp(v.pixelsPerUnit * factor, MIN_PIXELS_PER_UNIT, MAX_PIXELS_PER_UNIT),
    }));
  }, []);

  return { viewport, panBy, zoomBy };
}

/** 컨테이너에 non-passive wheel 리스너를 붙여 확대/축소 시 페이지 스크롤을 막는다. */
export function useWheelZoom(containerRef: RefObject<HTMLElement>, zoomBy: (factor: number) => void) {
  const zoomByRef = useRef(zoomBy);
  zoomByRef.current = zoomBy;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      e.preventDefault();
      zoomByRef.current(e.deltaY < 0 ? 1.1 : 0.9);
    };
    el.addEventListener("wheel", handler, { passive: false });
    return () => el.removeEventListener("wheel", handler);
  }, [containerRef]);
}
