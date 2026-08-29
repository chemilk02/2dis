/**
 * Custom Mode에서 사용자가 자신의 provider를 등록할 수 있도록 하는 최소 인터페이스.
 * Standard Mode 기본 provider는 KureV1Provider, 외부 API를 쓰려면 이 인터페이스를 구현해 등록한다.
 */
export interface EmbeddingProvider {
  readonly modelId: string;
  readonly dimension: number;
  embed(texts: string[]): Promise<number[][]>;
}
