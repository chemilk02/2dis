import type { InfiniteCanvas2DProps } from "./types";
import { WebCanvas } from "./WebCanvas";
import { CoordCanvas } from "./CoordCanvas";

/**
 * 가로·세로 양방향 무한 스크롤 2D 게시글 캔버스. 01-functional-spec.md FR-5 구현체.
 * layoutType="web"(기본): 좌표 그대로 자유 팬/줌.
 * layoutType="coord": 겹치지 않는 균등 그리드 + 휠/드래그 한 번에 셀 1개씩 이동.
 */
export function InfiniteCanvas2D(props: InfiniteCanvas2DProps) {
  return props.layoutType === "coord" ? <CoordCanvas {...props} /> : <WebCanvas {...props} />;
}
