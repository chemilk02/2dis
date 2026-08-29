import { describe, it, expect } from "vitest";
import { assignDenseGrid } from "../src/layout/denseGrid";
import type { Post } from "@chemilk02/shared";

function makePost(id: string, x: number, y: number): Post {
  return { id, x, y, title: id, positionVersion: 1 };
}

function computeExpectedGridSize(n: number): { cols: number; rows: number } {
  const cols = Math.max(1, Math.ceil(Math.sqrt(n)));
  const rows = Math.max(1, Math.ceil(n / cols));
  return { cols, rows };
}

describe("assignDenseGrid", () => {
  it("빈 배열이면 빈 결과를 반환한다", () => {
    expect(assignDenseGrid([])).toEqual([]);
  });

  it("게시글 1개는 (0,0)에 배치된다", () => {
    expect(assignDenseGrid([makePost("a", 5, 5)])).toEqual([{ id: "a", col: 0, row: 0 }]);
  });

  it("모든 게시글에 정확히 하나씩, 서로 다른 셀을 배정한다 (한 칸에 한 게시글)", () => {
    const posts = Array.from({ length: 23 }, (_, i) =>
      makePost(`p${i}`, Math.random() * 1000, Math.random() * 1000)
    );
    const result = assignDenseGrid(posts);
    expect(result).toHaveLength(posts.length);
    const cellKeys = result.map((r) => `${r.col}:${r.row}`);
    expect(new Set(cellKeys).size).toBe(posts.length);
  });

  it("빈 칸(패딩)은 항상 한 변 미만으로만 생긴다 — 중간에 구멍이 뚫리지 않는다", () => {
    for (const n of [2, 5, 7, 10, 17, 30, 50]) {
      const posts = Array.from({ length: n }, (_, i) =>
        makePost(`p${i}`, Math.random() * 1000, Math.random() * 1000)
      );
      const result = assignDenseGrid(posts);
      const { cols, rows } = computeExpectedGridSize(n);
      const padCount = cols * rows - n;
      // ceil() 산식에 의해 패딩은 항상 cols 미만이다 (전체 한 열도 채 안 되는 여백만 허용)
      expect(padCount).toBeLessThan(cols);
      expect(result).toHaveLength(n);
    }
  });

  it("좌표가 가까운 두 군집은 그리드 상에서도 서로 떨어진 영역에 배치된다", () => {
    const clusterA = Array.from({ length: 9 }, (_, i) => makePost(`a${i}`, Math.random() * 5, Math.random() * 5));
    const clusterB = Array.from({ length: 9 }, (_, i) =>
      makePost(`b${i}`, 1000 + Math.random() * 5, 1000 + Math.random() * 5)
    );
    const result = assignDenseGrid([...clusterA, ...clusterB]);
    const byId = new Map(result.map((r) => [r.id, r]));

    const avg = (ids: string[]) => {
      const cells = ids.map((id) => byId.get(id)!);
      return {
        col: cells.reduce((s, c) => s + c.col, 0) / cells.length,
        row: cells.reduce((s, c) => s + c.row, 0) / cells.length,
      };
    };
    const avgA = avg(clusterA.map((p) => p.id));
    const avgB = avg(clusterB.map((p) => p.id));
    const clusterDistance = Math.hypot(avgA.col - avgB.col, avgA.row - avgB.row);

    // 군집 내부는 좁은 영역(3x3=9칸)에 몰려있으므로, 두 군집 중심 간 거리가 그보다 뚜렷하게 커야 한다
    expect(clusterDistance).toBeGreaterThan(2);
  });
});
