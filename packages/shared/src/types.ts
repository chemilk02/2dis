/** 좌표 평면 상의 게시글. server-adapter가 반환하고 react-canvas가 렌더링하는 단위. */
export interface Post {
  id: string;
  x: number;
  y: number;
  title: string;
  thumbnailUrl?: string;
  positionVersion: number;
}

export interface BoundingBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export type MergeStrategy = "none" | "concat_text" | "weighted_vector_average";

export interface EmbeddingColumnConfig {
  name: string;
  weight: number;
}

export type EmbeddingMode = "standard" | "custom";

export interface EmbeddingConfig {
  configVersion: number;
  mode: EmbeddingMode;
  modelId: string;
  mergeStrategy: MergeStrategy;
  columns: EmbeddingColumnConfig[];
}

/** Standard Mode 기본값. 02-api-spec.md / 03-db-requirements.md 기준 고정값. */
export const STANDARD_EMBEDDING_CONFIG: Omit<EmbeddingConfig, "configVersion"> = {
  mode: "standard",
  modelId: "kure-v1",
  mergeStrategy: "none",
  columns: [{ name: "content", weight: 1 }],
};

export interface DwellEvent {
  postId: string;
  dwellMs: number;
  viewedAt: string;
}

export interface DwellEventBatch {
  userId: string;
  sessionId: string;
  events: DwellEvent[];
}

export type InitialViewportBasis = "dwell_sampling" | "cold_start";

export interface InitialViewportResponse {
  x: number;
  y: number;
  sourcePostId: string | null;
  basis: InitialViewportBasis;
}

export interface PostsTileResponse {
  posts: Post[];
  truncated: boolean;
}
