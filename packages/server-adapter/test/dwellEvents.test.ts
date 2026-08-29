import { describe, it, expect } from "vitest";
import { filterValidDwellEvents } from "../src/handlers/dwellEvents";

describe("filterValidDwellEvents", () => {
  it("최소 유효 체류시간(300ms) 미만 이벤트를 걸러낸다", () => {
    const { valid, rejectedCount } = filterValidDwellEvents([
      { postId: "1", dwellMs: 4200, viewedAt: "2026-01-01T00:00:00Z" },
      { postId: "2", dwellMs: 100, viewedAt: "2026-01-01T00:00:00Z" },
    ]);
    expect(valid).toHaveLength(1);
    expect(valid[0].postId).toBe("1");
    expect(rejectedCount).toBe(1);
  });

  it("경계값(300ms)은 유효로 처리한다", () => {
    const { valid } = filterValidDwellEvents([
      { postId: "1", dwellMs: 300, viewedAt: "2026-01-01T00:00:00Z" },
    ]);
    expect(valid).toHaveLength(1);
  });
});
