import { describe, it, expect } from "vitest";
import { computeContentHash } from "../src/hashing";

describe("computeContentHash", () => {
  it("is stable regardless of column declaration order", () => {
    const row = { title: "t", content: "c" };
    const a = computeContentHash(row, [
      { name: "title", weight: 1 },
      { name: "content", weight: 1 },
    ]);
    const b = computeContentHash(row, [
      { name: "content", weight: 1 },
      { name: "title", weight: 1 },
    ]);
    expect(a).toBe(b);
  });

  it("changes when a tracked column value changes", () => {
    const columns = [{ name: "content", weight: 1 }];
    const a = computeContentHash({ content: "before" }, columns);
    const b = computeContentHash({ content: "after" }, columns);
    expect(a).not.toBe(b);
  });
});
