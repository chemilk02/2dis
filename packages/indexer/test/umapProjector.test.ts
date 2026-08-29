import { describe, it, expect } from "vitest";
import { fitProjection, UmapProjector } from "../src/projection/umapProjector";

describe("fitProjection", () => {
  it("포인트가 너무 적으면 원점 좌표로 대체한다", () => {
    const result = fitProjection(
      new Map([
        ["a", [1, 2]],
        ["b", [3, 4]],
      ])
    );
    expect(result.get("a")).toEqual({ x: 0, y: 0 });
    expect(result.get("b")).toEqual({ x: 0, y: 0 });
  });

  it("모든 입력 벡터에 대해 2D 좌표를 반환한다", () => {
    const vectors = new Map<string, number[]>();
    for (let i = 0; i < 10; i++) {
      vectors.set(`id-${i}`, [Math.random(), Math.random(), Math.random()]);
    }
    const result = fitProjection(vectors);
    expect(result.size).toBe(10);
    for (const point of result.values()) {
      expect(typeof point.x).toBe("number");
      expect(typeof point.y).toBe("number");
    }
  });
});

describe("UmapProjector", () => {
  it("fit 없이 transform을 호출하면 에러를 던진다", () => {
    const projector = new UmapProjector();
    expect(() => projector.transform([[1, 2]])).toThrow();
  });
});
