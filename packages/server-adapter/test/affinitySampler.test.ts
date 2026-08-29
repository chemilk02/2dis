import { describe, it, expect } from "vitest";
import { sampleByAffinity } from "../src/sampling/affinitySampler";

describe("sampleByAffinity", () => {
  it("후보가 없으면 null을 반환한다", () => {
    expect(sampleByAffinity([], 1)).toBeNull();
  });

  it("random()이 반환하는 값에 따라 결정적으로 후보를 선택한다", () => {
    const candidates = [
      { postId: "a", score: 10 },
      { postId: "b", score: 0 },
    ];
    // temperature가 매우 작으면 최고 점수(a)의 확률이 거의 1에 수렴한다
    const pick = sampleByAffinity(candidates, 0.01, () => 0.0);
    expect(pick).toBe("a");
  });

  it("random()이 1에 가까우면 누적 가중치 끝의 후보를 선택한다", () => {
    const candidates = [
      { postId: "a", score: 5 },
      { postId: "b", score: 5 },
    ];
    // 동일 점수(균등 분포)일 때 threshold가 1 근처면 마지막 후보가 뽑힌다
    const pick = sampleByAffinity(candidates, 1, () => 0.999999);
    expect(pick).toBe("b");
  });

  it("temperature가 0 이하이면 에러를 던진다", () => {
    expect(() => sampleByAffinity([{ postId: "a", score: 1 }], 0)).toThrow();
  });
});
