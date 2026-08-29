import type { EmbeddingConfig } from "@chemilk02/shared";
import type { EmbeddingProvider } from "./EmbeddingProvider";
import { concatText, weightedVectorAverage } from "../merge";

export type PostRow = Record<string, string | null | undefined>;

/**
 * FR-1.1/FR-1.2: config.mergeStrategy에 따라 단일 컬럼(Standard) 또는
 * 다중 컬럼(Custom: concat_text | weighted_vector_average)을 하나의 벡터로 변환한다.
 */
export async function embedRows(
  rows: PostRow[],
  config: EmbeddingConfig,
  provider: EmbeddingProvider
): Promise<number[][]> {
  if (config.mergeStrategy === "weighted_vector_average") {
    const perColumnVectors = await Promise.all(
      config.columns.map((col) => provider.embed(rows.map((row) => row[col.name] ?? "")))
    );
    const weights = config.columns.map((col) => col.weight);
    return rows.map((_, rowIndex) =>
      weightedVectorAverage(
        perColumnVectors.map((columnVectors) => columnVectors[rowIndex]),
        weights
      )
    );
  }

  // mergeStrategy === "none"(Standard 단일 컬럼) | "concat_text" — 텍스트 하나로 합쳐 임베딩 1회 호출
  const texts = rows.map((row) => concatText(row, config.columns));
  return provider.embed(texts);
}
