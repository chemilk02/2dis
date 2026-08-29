export interface GridCell {
  col: number;
  row: number;
}

const MAX_SEARCH_RADIUS = 32;

/**
 * 목표 셀(targetCol, targetRow)이 이미 점유돼 있으면 나선형으로 가장 가까운 빈 셀을 찾는다.
 * web type의 미세 겹침 방지(avoidOverlap)와 coord type의 균등 그리드 배치가 공유하는 핵심 알고리즘 —
 * 두 모드의 차이는 이 함수가 아니라 호출 시 넘기는 셀 크기(spacing)와 렌더링 방식에 있다.
 */
export function findNearestFreeCell(occupied: Set<string>, targetCol: number, targetRow: number): GridCell {
  const key = (col: number, row: number) => `${col}:${row}`;
  if (!occupied.has(key(targetCol, targetRow))) return { col: targetCol, row: targetRow };

  for (let radius = 1; radius <= MAX_SEARCH_RADIUS; radius++) {
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const col = targetCol + dx;
        const row = targetRow + dy;
        if (!occupied.has(key(col, row))) return { col, row };
      }
    }
  }
  // 극단적으로 밀집된 경우 겹침을 허용한다 (원래 목표 셀 그대로 반환)
  return { col: targetCol, row: targetRow };
}
