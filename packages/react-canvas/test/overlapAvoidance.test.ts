import { describe, it, expect } from "vitest";
import { avoidOverlap } from "../src/layout/overlapAvoidance";
import type { Post } from "@chemilk02/shared";

function makePost(id: string, x: number, y: number): Post {
  return { id, x, y, title: id, positionVersion: 1 };
}

describe("avoidOverlap", () => {
  it("겹치지 않는 게시글은 원좌표 격자에 그대로 배치한다", () => {
    const posts = [makePost("a", 0, 0), makePost("b", 100, 100)];
    const result = avoidOverlap(posts, 6);
    expect(result[0].layoutX).toBe(0);
    expect(result[0].layoutY).toBe(0);
    expect(result[1].layoutX).toBe(102); // round(100/6)*6
  });

  it("같은 좌표의 게시글은 서로 다른 셀로 밀려난다", () => {
    const posts = [makePost("a", 0, 0), makePost("b", 0, 0), makePost("c", 0, 0)];
    const result = avoidOverlap(posts, 6);
    const positions = result.map((p) => `${p.layoutX}:${p.layoutY}`);
    expect(new Set(positions).size).toBe(3);
  });

  it("coord type처럼 큰 spacing을 넘기면 모든 좌표가 그 배수로 정렬된다", () => {
    const posts = [makePost("a", 3.2, -7.9), makePost("b", 105.4, 12.1), makePost("c", -50, 50)];
    const spacing = 220;
    const result = avoidOverlap(posts, spacing);
    for (const p of result) {
      expect(Number.isInteger(p.layoutX / spacing)).toBe(true);
      expect(Number.isInteger(p.layoutY / spacing)).toBe(true);
    }
  });
});
