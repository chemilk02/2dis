import { useEffect, useRef, useState } from "react";
import type { Post } from "@chemilk02/shared";
import type { FetchTileFn, Viewport } from "../types";
import { computeVisibleTileKeys, tileKeyToId, tileKeyToBoundingBox } from "../layout/tiling";

export interface UseTileFetcherOptions {
  viewport: Viewport;
  fetchTile: FetchTileFn;
  tileWorldSize?: number;
}

const DEFAULT_TILE_WORLD_SIZE = 200;

/**
 * FR-5.2: 뷰포트에 걸치는 타일만 fetch하고, 화면에서 멀어진 타일은 정리(가상화)한다.
 * 가로/세로 두 축을 동일한 타일 격자로 다루므로 2D 무한 스크롤이 자연스럽게 성립한다.
 */
export function useTileFetcher({
  viewport,
  fetchTile,
  tileWorldSize = DEFAULT_TILE_WORLD_SIZE,
}: UseTileFetcherOptions) {
  const [postsByTile, setPostsByTile] = useState<Map<string, Post[]>>(new Map());
  const loadedTileIds = useRef(new Set<string>());
  const inFlightTileIds = useRef(new Set<string>());

  useEffect(() => {
    if (viewport.width === 0 || viewport.height === 0) return;

    const visibleKeys = computeVisibleTileKeys(viewport, tileWorldSize);
    const toLoad = visibleKeys.filter((key) => {
      const id = tileKeyToId(key);
      return !loadedTileIds.current.has(id) && !inFlightTileIds.current.has(id);
    });

    toLoad.forEach((key) => {
      const id = tileKeyToId(key);
      inFlightTileIds.current.add(id);
      fetchTile(tileKeyToBoundingBox(key, tileWorldSize))
        .then((result) => {
          loadedTileIds.current.add(id);
          setPostsByTile((prev) => {
            const next = new Map(prev);
            next.set(id, result.posts);
            return next;
          });
        })
        .catch((err) => {
          console.error(`[react-canvas] tile fetch failed (${id}):`, err);
        })
        .finally(() => {
          inFlightTileIds.current.delete(id);
        });
    });

    const visibleIds = new Set(visibleKeys.map(tileKeyToId));
    setPostsByTile((prev) => {
      let changed = false;
      const next = new Map(prev);
      for (const id of next.keys()) {
        if (!visibleIds.has(id)) {
          next.delete(id);
          loadedTileIds.current.delete(id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewport.centerX, viewport.centerY, viewport.pixelsPerUnit, viewport.width, viewport.height, fetchTile, tileWorldSize]);

  const posts: Post[] = [];
  for (const tilePosts of postsByTile.values()) posts.push(...tilePosts);

  return { posts };
}
