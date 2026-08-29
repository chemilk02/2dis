import { pipeline } from "@xenova/transformers";
import type { EmbeddingProvider } from "../EmbeddingProvider";

/**
 * Standard Mode 기본 provider. transformers.js(ONNX Runtime)로 로컬 추론한다.
 *
 * 주의: @xenova/transformers는 저장소에 ONNX로 변환된 가중치(`onnx/` 서브폴더)가 있어야 로드된다.
 * nlpai-lab/KURE-v1 원본은 PyTorch(safetensors)로만 배포되므로, 실제 배포 전 ONNX 변환본을
 * Hugging Face에 올리고 그 repo id를 생성자 인자로 지정해야 한다 (예: 자체 미러 "myorg/KURE-v1-onnx").
 * 변환 전까지는 로컬 검증용으로 호환 가능한 다국어 ONNX 임베딩 모델(예: "Xenova/bge-m3")을 대체 지정할 수 있다.
 */
export class KureV1Provider implements EmbeddingProvider {
  readonly modelId = "kure-v1";
  readonly dimension = 1024;

  private extractorPromise: Promise<any> | null = null;

  constructor(private readonly modelRepo: string = "Xenova/bge-m3") {}

  private async getExtractor(): Promise<any> {
    if (!this.extractorPromise) {
      this.extractorPromise = pipeline("feature-extraction", this.modelRepo);
    }
    return this.extractorPromise;
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const extractor = await this.getExtractor();
    const vectors: number[][] = [];
    for (const text of texts) {
      const output = await extractor(text, { pooling: "mean", normalize: true });
      vectors.push(Array.from(output.data as Float32Array));
    }
    return vectors;
  }
}
