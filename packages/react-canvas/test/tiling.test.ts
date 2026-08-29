import { describe, it, expect } from "vitest";
import {
  computeVisibleTileKeys,
  tileKeyToId,
  tileKeyToBoundingBox,
  viewportToBoundingBox,
} from "../src/layout/tiling";
import type { Viewport } from "../src/types";

const baseViewport: Viewport = {
  centerX: 0,
  centerY: 0,
  pixelsPerUnit: 10,
  width: 200,
  height: 100,
};

describe("viewportToBoundingBox", () => {
  it("뷰포트 중심과 픽셀 밀도로부터 월드 좌표 bounding box를 계산한다", () => {
    const box = viewportToBoundingBox(baseViewport);
    expect(box).toEqual({ minX: -10, maxX: 10, minY: -5, maxY: 5 });
  });
});

describe("computeVisibleTileKeys", () => {
  it("가로/세로 양방향 모두 버퍼를 포함한 타일 격자를 반환한다", () => {
    const keys = computeVisibleTileKeys(baseViewport, 10);
    const txs = keys.map((k) => k.tx);
    const tys = keys.map((k) => k.ty);
    // bbox: x[-10,10] y[-5,5], tileSize=10 → tx -2..1(버퍼포함), ty -1..0(버퍼포함)
    expect(Math.min(...txs)).toBeLessThanOrEqual(-2);
    expect(Math.max(...txs)).toBeGreaterThanOrEqual(0);
    expect(Math.min(...tys)).toBeLessThanOrEqual(-1);
    expect(Math.max(...tys)).toBeGreaterThanOrEqual(0);
  });

  it("뷰포트를 오른쪽/아래로 이동하면 다른 타일 집합이 나온다 (2D 무한 스크롤)", () => {
    const keysAtOrigin = new Set(computeVisibleTileKeys(baseViewport, 10).map(tileKeyToId));
    const movedViewport: Viewport = { ...baseViewport, centerX: 500, centerY: 500 };
    const keysMoved = new Set(computeVisibleTileKeys(movedViewport, 10).map(tileKeyToId));

    const overlap = [...keysAtOrigin].some((id) => keysMoved.has(id));
    expect(overlap).toBe(false);
  });
});

describe("tileKeyToBoundingBox", () => {
  it("타일 키를 월드 좌표 bounding box로 되돌린다", () => {
    const box = tileKeyToBoundingBox({ tx: 2, ty: -1 }, 10);
    expect(box).toEqual({ minX: 20, maxX: 30, minY: -10, maxY: 0 });
  });
});
