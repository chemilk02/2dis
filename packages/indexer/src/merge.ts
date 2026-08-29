import type { EmbeddingColumnConfig } from "@chemilk02/shared";

/**
 * FR-1.2 concat_text: 선택된 컬럼 텍스트를 순서대로 이어붙여 단일 임베딩 호출 1회로 처리한다.
 * columns는 order_index 순서로 정렬되어 들어온다고 가정한다.
 */
export function concatText(
  row: Record<string, string | null | undefined>,
  columns: EmbeddingColumnConfig[]
): string {
  return columns.map((col) => row[col.name] ?? "").join("\n");
}

/**
 * FR-1.2 weighted_vector_average: 컬럼별로 개별 임베딩된 벡터를 가중 평균한다.
 * 가중치 합이 1이 아니면 정규화한다 (03-db-requirements.md 4번).
 */
export function weightedVectorAverage(vectors: number[][], weights: number[]): number[] {
  if (vectors.length === 0) {
    throw new Error("weightedVectorAverage: at least one vector is required");
  }
  if (vectors.length !== weights.length) {
    throw new Error("weightedVectorAverage: vectors and weights length mismatch");
  }
  const dim = vectors[0].length;
  const weightSum = weights.reduce((sum, w) => sum + w, 0);
  if (weightSum <= 0) {
    throw new Error("weightedVectorAverage: weight sum must be positive");
  }
  const normalizedWeights = weights.map((w) => w / weightSum);

  const result = new Array<number>(dim).fill(0);
  for (let v = 0; v < vectors.length; v++) {
    const vector = vectors[v];
    if (vector.length !== dim) {
      throw new Error("weightedVectorAverage: all vectors must share the same dimension");
    }
    const weight = normalizedWeights[v];
    for (let i = 0; i < dim; i++) {
      result[i] += vector[i] * weight;
    }
  }
  return result;
}
