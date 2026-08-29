import { UMAP } from "umap-js";

export interface Point2D {
  x: number;
  y: number;
}

const MIN_POINTS_FOR_UMAP = 4;

/**
 * umap-js 기본 출력은 보통 -10~10 사이의 작은 실수 범위로 나온다. react-canvas의 기본
 * tileWorldSize(200)/minCardSpacing(6) 같은 "캔버스 친화적" 상수와 스케일을 맞추기 위해
 * 저장 전에 이 배율만큼 확대한다.
 */
export const DEFAULT_PROJECTION_SCALE = 100;

function toPointMap(ids: string[], coords: number[][], scale: number): Map<string, Point2D> {
  return new Map(ids.map((id, i) => [id, { x: coords[i][0] * scale, y: coords[i][1] * scale }]));
}

/**
 * FR-2.3 콜드 스타트 / 주기적 전체 재학습 경로: 코퍼스 전체 벡터를 한 번에 fit한다.
 * 포인트 수가 너무 적으면(UMAP 이웃 탐색이 성립하지 않음) 원점 근처에 임시 배치한다.
 */
export function fitProjection(
  vectorsById: Map<string, number[]>,
  scale: number = DEFAULT_PROJECTION_SCALE
): Map<string, Point2D> {
  const ids = [...vectorsById.keys()];
  if (ids.length === 0) return new Map();

  if (ids.length < MIN_POINTS_FOR_UMAP) {
    return toPointMap(ids, ids.map(() => [0, 0]), scale);
  }

  const data = ids.map((id) => vectorsById.get(id)!);
  const nNeighbors = Math.max(2, Math.min(15, data.length - 1));
  const umap = new UMAP({ nComponents: 2, nNeighbors });
  const embedding = umap.fit(data);
  return toPointMap(ids, embedding, scale);
}

/**
 * FR-2.3 평상시 경로: 기존 벡터로 학습한 투영에 신규 벡터만 근사 투영(transform)한다.
 * 전체 재학습보다 저렴하지만, 이 프로세스가 살아있는 동안에만 유효한 모델이다 — 인덱서
 * 프로세스가 매 배치 재시작되는 배포에서는 fitProjection(전체 재학습)으로 대체해야 한다.
 */
export class UmapProjector {
  private umap: UMAP | null = null;

  constructor(private readonly scale: number = DEFAULT_PROJECTION_SCALE) {}

  fit(vectors: number[][]): void {
    if (vectors.length < MIN_POINTS_FOR_UMAP) {
      throw new Error("UmapProjector.fit requires at least 4 vectors");
    }
    const nNeighbors = Math.max(2, Math.min(15, vectors.length - 1));
    this.umap = new UMAP({ nComponents: 2, nNeighbors });
    this.umap.fit(vectors);
  }

  transform(vectors: number[][]): Point2D[] {
    if (!this.umap) throw new Error("UmapProjector.transform called before fit");
    if (vectors.length === 0) return [];
    const embedding = this.umap.transform(vectors);
    return embedding.map(([x, y]) => ({ x: x * this.scale, y: y * this.scale }));
  }
}
