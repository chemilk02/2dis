import type { EmbeddingProvider } from "../EmbeddingProvider";

interface OpenAIEmbeddingResponse {
  data: { embedding: number[]; index: number }[];
}

/**
 * Custom Mode에서 관리형 API를 쓰고 싶을 때 등록하는 예시 provider.
 * 02-api-spec.md의 embedding-config에서 modelId를 "openai-text-embedding-3-small" 등으로
 * 지정했을 때 이 provider가 매핑된다고 가정한다.
 */
export class OpenAIProvider implements EmbeddingProvider {
  readonly dimension: number;

  constructor(
    private readonly apiKey: string,
    readonly modelId: string = "text-embedding-3-small",
    dimension = 1536
  ) {
    this.dimension = dimension;
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const response = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.modelId,
        input: texts,
        dimensions: this.dimension,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`OpenAI embeddings request failed (${response.status}): ${body}`);
    }

    const parsed = (await response.json()) as OpenAIEmbeddingResponse;
    return parsed.data.sort((a, b) => a.index - b.index).map((item) => item.embedding);
  }
}
