import type { BoundingBox } from "@chemilk02/shared";
import type { Viewport, TileKey } from "../types";

/** 화면 밖 한 겹을 미리 로드해 패닝 중 빈 화면이 보이지 않게 한다. */
const BUFFER_TILES = 1;

export function viewportToBoundingBox(viewport: Viewport): BoundingBox {
  const halfWidthWorld = viewport.width / 2 / viewport.pixelsPerUnit;
  const halfHeightWorld = viewport.height / 2 / viewport.pixelsPerUnit;
  return {
    minX: viewport.centerX - halfWidthWorld,
    maxX: viewport.centerX + halfWidthWorld,
    minY: viewport.centerY - halfHeightWorld,
    maxY: viewport.centerY + halfHeightWorld,
  };
}

/**
 * FR-5.2: 뷰포트를 정사각 타일 격자로 나눴을 때 현재 화면(+버퍼)에 걸치는 타일 키 목록을 구한다.
 * 가로/세로 두 축 모두 동일한 방식으로 다뤄 2차원 무한 스크롤을 구현한다.
 */
export function computeVisibleTileKeys(viewport: Viewport, tileWorldSize: number): TileKey[] {
  const box = viewportToBoundingBox(viewport);
  const minTx = Math.floor(box.minX / tileWorldSize) - BUFFER_TILES;
  const maxTx = Math.floor(box.maxX / tileWorldSize) + BUFFER_TILES;
  const minTy = Math.floor(box.minY / tileWorldSize) - BUFFER_TILES;
  const maxTy = Math.floor(box.maxY / tileWorldSize) + BUFFER_TILES;

  const keys: TileKey[] = [];
  for (let tx = minTx; tx <= maxTx; tx++) {
    for (let ty = minTy; ty <= maxTy; ty++) {
      keys.push({ tx, ty });
    }
  }
  return keys;
}

export function tileKeyToId(key: TileKey): string {
  return `${key.tx}:${key.ty}`;
}

export function tileKeyToBoundingBox(key: TileKey, tileWorldSize: number): BoundingBox {
  return {
    minX: key.tx * tileWorldSize,
    maxX: (key.tx + 1) * tileWorldSize,
    minY: key.ty * tileWorldSize,
    maxY: (key.ty + 1) * tileWorldSize,
  };
}
