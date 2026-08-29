import type { Post } from "@chemilk02/shared";
import { findNearestFreeCell } from "./gridPacking";

export interface PositionedPost extends Post {
  layoutX: number;
  layoutY: number;
}

/**
 * 좌표가 가까운 게시글끼리 카드가 겹치지 않도록 spacing 크기의 격자에 스냅한다.
 * 원본 임베딩 좌표(x, y)는 그대로 두고, 렌더링 전용 좌표(layoutX, layoutY)를 별도 계산한다.
 *
 * 이 함수는 두 곳에서 재사용된다:
 * - web type(FR-5.2): spacing을 작게(minCardSpacing) 줘서 원래 좌표를 거의 그대로 두되
 *   완전히 겹치는 경우만 미세하게 밀어낸다.
 * - coord type: spacing을 카드 픽셀 크기에 맞춰 크게 줘서 좌표를 균등한 그리드 인덱스로
 *   완전히 정렬시킨다 (useGridNavigation과 함께 사용).
 */
export function avoidOverlap(posts: Post[], spacing: number): PositionedPost[] {
  const occupied = new Set<string>();
  const result: PositionedPost[] = [];

  for (const post of posts) {
    const targetCol = Math.round(post.x / spacing);
    const targetRow = Math.round(post.y / spacing);
    const { col, row } = findNearestFreeCell(occupied, targetCol, targetRow);
    occupied.add(`${col}:${row}`);
    result.push({ ...post, layoutX: col * spacing, layoutY: row * spacing });
  }

  return result;
}
