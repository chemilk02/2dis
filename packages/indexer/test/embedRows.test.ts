import { describe, it, expect } from "vitest";
import type { EmbeddingConfig } from "@chemilk02/shared";
import { embedRows } from "../src/embedding/embedRows";
import type { EmbeddingProvider } from "../src/embedding/EmbeddingProvider";

class MockProvider implements EmbeddingProvider {
  modelId = "mock";
  dimension = 2;
  calls: string[][] = [];

  async embed(texts: string[]): Promise<number[][]> {
    this.calls.push(texts);
    return texts.map((t) => [t.length, 0]);
  }
}

describe("embedRows", () => {
  it("Standard Mode(단일 컬럼, mergeStrategy=none)는 provider를 한 번만 호출한다", async () => {
    const provider = new MockProvider();
    const config: EmbeddingConfig = {
      configVersion: 1,
      mode: "standard",
      modelId: "kure-v1",
      mergeStrategy: "none",
      columns: [{ name: "content", weight: 1 }],
    };
    const rows = [
      { id: "1", content: "hello" },
      { id: "2", content: "hi" },
    ];

    const vectors = await embedRows(rows, config, provider);

    expect(provider.calls).toHaveLength(1);
    expect(vectors).toEqual([
      [5, 0],
      [2, 0],
    ]);
  });

  it("weighted_vector_average는 컬럼별로 호출한 뒤 가중 평균한다", async () => {
    const provider = new MockProvider();
    const config: EmbeddingConfig = {
      configVersion: 2,
      mode: "custom",
      modelId: "mock",
      mergeStrategy: "weighted_vector_average",
      columns: [
        { name: "title", weight: 1 },
        { name: "content", weight: 3 },
      ],
    };
    const rows = [{ id: "1", title: "ab", content: "abcd" }];

    const vectors = await embedRows(rows, config, provider);

    expect(provider.calls).toHaveLength(2);
    // title 길이 2(가중치1) + content 길이 4(가중치3) => (2*1 + 4*3) / 4 = 3.5
    expect(vectors[0][0]).toBeCloseTo(3.5);
  });
});
