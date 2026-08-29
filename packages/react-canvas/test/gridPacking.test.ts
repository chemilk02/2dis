import { describe, it, expect } from "vitest";
import { findNearestFreeCell } from "../src/layout/gridPacking";

describe("findNearestFreeCell", () => {
  it("목표 셀이 비어있으면 그대로 반환한다", () => {
    expect(findNearestFreeCell(new Set(), 3, -2)).toEqual({ col: 3, row: -2 });
  });

  it("목표 셀이 점유돼 있으면 가장 가까운 빈 셀을 찾는다", () => {
    const occupied = new Set(["0:0"]);
    const result = findNearestFreeCell(occupied, 0, 0);
    expect(result).not.toEqual({ col: 0, row: 0 });
    // 반경 1 이내(8방향 인접 셀) 중 하나여야 한다
    expect(Math.max(Math.abs(result.col), Math.abs(result.row))).toBe(1);
  });

  it("여러 겹의 셀이 점유돼 있으면 점점 더 넓게 탐색한다", () => {
    const occupied = new Set<string>();
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) occupied.add(`${dx}:${dy}`);
    }
    const result = findNearestFreeCell(occupied, 0, 0);
    expect(occupied.has(`${result.col}:${result.row}`)).toBe(false);
    expect(Math.max(Math.abs(result.col), Math.abs(result.row))).toBe(2);
  });
});
