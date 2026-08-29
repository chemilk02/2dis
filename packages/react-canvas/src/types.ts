import type { ReactNode } from "react";
import type { BoundingBox, DwellEventBatch, Post, PostsTileResponse } from "@chemilk02/shared";

export interface Viewport {
  centerX: number;
  centerY: number;
  /** 화면 픽셀 / 월드 좌표 1단위. 값이 클수록 확대된 상태다. */
  pixelsPerUnit: number;
  width: number;
  height: number;
}

export interface TileKey {
  tx: number;
  ty: number;
}

/** server-adapter의 GET /api/posts/tile 과 동일한 계약. 02-api-spec.md 1절 참고. */
export type FetchTileFn = (box: BoundingBox) => Promise<PostsTileResponse>;

/** "web": 좌표 그대로 자유 팬/줌(기존 방식). "coord": 겹치지 않는 균등 그리드 + 스크롤 1칸씩 이동. */
export type CanvasLayoutType = "web" | "coord";

export interface InfiniteCanvas2DProps {
  /** GET /api/viewport/initial 응답의 {x, y} — 체류시간 기반 확률적 초기 위치 (FR-4.3). */
  initialViewport: { x: number; y: number };
  fetchTile: FetchTileFn;
  userId: string;
  sessionId: string;
  onDwellBatch: (batch: DwellEventBatch) => void;
  renderCard?: (post: Post) => ReactNode;
  tileWorldSize?: number;
  /** 카드 간 최소 간격(월드 단위). web type의 미세 겹침 방지, coord type의 그리드 셀 크기로 쓰인다. */
  minCardSpacing?: number;
  className?: string;
  layoutType?: CanvasLayoutType;
  /** coord type 전용: 그리드 한 칸의 화면 픽셀 크기 (기본 220) */
  coordCellPixelSize?: number;
}
