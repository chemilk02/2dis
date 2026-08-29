import { useCallback, useEffect, useRef } from "react";
import type { DwellEvent, DwellEventBatch } from "@chemilk02/shared";

export interface UseDwellTrackingOptions {
  userId: string;
  sessionId: string;
  onFlush: (batch: DwellEventBatch) => void;
  /** 게시글이 이 비율 이상 보여야 "노출 중"으로 카운트한다 (기본 50%). */
  visibilityThreshold?: number;
  flushIntervalMs?: number;
}

/**
 * FR-4.1/FR-5.4: IntersectionObserver로 게시글별 노출 시간을 측정해 주기적으로 배치 전송한다.
 * 최소 유효 시간 필터링은 서버(server-adapter)에서도 한 번 더 수행한다.
 */
export function useDwellTracking({
  userId,
  sessionId,
  onFlush,
  visibilityThreshold = 0.5,
  flushIntervalMs = 10000,
}: UseDwellTrackingOptions) {
  const visibleSinceRef = useRef(new Map<string, number>());
  const pendingRef = useRef<DwellEvent[]>([]);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const flush = useCallback(() => {
    if (pendingRef.current.length === 0) return;
    const events = pendingRef.current;
    pendingRef.current = [];
    onFlush({ userId, sessionId, events });
  }, [userId, sessionId, onFlush]);

  useEffect(() => {
    observerRef.current = new IntersectionObserver(
      (entries) => {
        const now = Date.now();
        for (const entry of entries) {
          const postId = entry.target.getAttribute("data-post-id");
          if (!postId) continue;

          if (entry.intersectionRatio >= visibilityThreshold) {
            if (!visibleSinceRef.current.has(postId)) {
              visibleSinceRef.current.set(postId, now);
            }
          } else {
            const since = visibleSinceRef.current.get(postId);
            if (since !== undefined) {
              visibleSinceRef.current.delete(postId);
              pendingRef.current.push({
                postId,
                dwellMs: now - since,
                viewedAt: new Date(since).toISOString(),
              });
            }
          }
        }
      },
      { threshold: [0, visibilityThreshold, 1] }
    );
    return () => observerRef.current?.disconnect();
  }, [visibilityThreshold]);

  useEffect(() => {
    const interval = setInterval(flush, flushIntervalMs);
    return () => {
      clearInterval(interval);
      flush();
    };
  }, [flush, flushIntervalMs]);

  const observe = useCallback((el: Element | null) => {
    if (el && observerRef.current) observerRef.current.observe(el);
  }, []);

  return { observe };
}
