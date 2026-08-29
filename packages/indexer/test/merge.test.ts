import { describe, it, expect } from "vitest";
import { concatText, weightedVectorAverage } from "../src/merge";

describe("concatText", () => {
  it("joins column values in the given order", () => {
    const row = { title: "제목", content: "본문" };
    const text = concatText(row, [
      { name: "title", weight: 1 },
      { name: "content", weight: 1 },
    ]);
    expect(text).toBe("제목\n본문");
  });

  it("treats a missing column value as an empty string", () => {
    const text = concatText({}, [{ name: "title", weight: 1 }]);
    expect(text).toBe("");
  });
});

describe("weightedVectorAverage", () => {
  it("computes a normalized weighted average", () => {
    const result = weightedVectorAverage(
      [
        [1, 0],
        [0, 1],
      ],
      [3, 1]
    );
    expect(result[0]).toBeCloseTo(0.75);
    expect(result[1]).toBeCloseTo(0.25);
  });

  it("throws when vectors and weights length mismatch", () => {
    expect(() => weightedVectorAverage([[1, 0]], [1, 2])).toThrow();
  });

  it("throws on inconsistent vector dimensions", () => {
    expect(() =>
      weightedVectorAverage(
        [
          [1, 0],
          [1, 0, 0],
        ],
        [1, 1]
      )
    ).toThrow();
  });
});
