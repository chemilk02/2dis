import { describe, it, expect } from "vitest";
import { assertValidBounds, boundingBoxToPolygonWkt, InvalidBoundsError } from "../src/bbox";

describe("assertValidBounds", () => {
  it("허용 가능한 범위는 통과한다", () => {
    expect(() => assertValidBounds({ minX: 0, maxX: 10, minY: -5, maxY: 5 })).not.toThrow();
  });

  it("min이 max보다 크면 InvalidBoundsError를 던진다", () => {
    expect(() => assertValidBounds({ minX: 10, maxX: 0, minY: 0, maxY: 5 })).toThrow(InvalidBoundsError);
  });

  it("NaN/Infinity 값은 InvalidBoundsError를 던진다", () => {
    expect(() => assertValidBounds({ minX: NaN, maxX: 10, minY: 0, maxY: 5 })).toThrow(InvalidBoundsError);
  });
});

describe("boundingBoxToPolygonWkt", () => {
  it("사각형 폴리곤 WKT를 생성한다", () => {
    const wkt = boundingBoxToPolygonWkt({ minX: 0, maxX: 10, minY: 0, maxY: 5 });
    expect(wkt).toBe("POLYGON((0 0,10 0,10 5,0 5,0 0))");
  });
});
