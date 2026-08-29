import type { Post } from "@chemilk02/shared";

export interface GridAssignment {
  id: string;
  col: number;
  row: number;
}

interface WorkItem {
  post: Post | null;
  sortX: number;
  sortY: number;
}

/**
 * coord type: 게시글 개수만큼 정확히 채워지는 빈틈없는 사각 그리드를 만든다.
 *
 * 그리드의 더 긴 축을 절반씩 재귀적으로 나누고, 그때마다 게시글도 같은 좌표축(x 또는 y)으로
 * 정렬해 각 하위 사각형의 셀 수와 정확히 같은 개수로 나눠 담는다(KD-tree식 균형 분할).
 * 좌표가 가까운 게시글은 재귀 내내 같은 하위 사각형 안에 남기 때문에, 결과 그리드에서도
 * 서로 인접한 셀에 배치된다. 게시글 수가 cols*rows에 딱 맞아떨어지지 않으면 실제 데이터
 * 범위 밖의 더미 좌표를 채워 넣어 정렬 시 항상 한쪽 가장자리로 몰리게 하고, 결과에서는
 * 제외해 그 자리만 빈 칸으로 남긴다 — 즉 빈 칸은 전체 데이터의 가장자리에만 생기고,
 * 게시글들 사이 중간에는 생기지 않는다.
 */
export function assignDenseGrid(posts: Post[]): GridAssignment[] {
  const n = posts.length;
  if (n === 0) return [];

  const cols = Math.max(1, Math.ceil(Math.sqrt(n)));
  const rows = Math.max(1, Math.ceil(n / cols));
  const totalCells = cols * rows;

  const maxX = Math.max(...posts.map((p) => p.x));
  const maxY = Math.max(...posts.map((p) => p.y));

  const items: WorkItem[] = posts.map((p) => ({ post: p, sortX: p.x, sortY: p.y }));
  for (let i = posts.length; i < totalCells; i++) {
    items.push({ post: null, sortX: maxX + 1 + i, sortY: maxY + 1 + i });
  }

  const out: GridAssignment[] = [];
  partition(items, 0, cols, 0, rows, out);
  return out;
}

function partition(
  items: WorkItem[],
  colStart: number,
  colEnd: number,
  rowStart: number,
  rowEnd: number,
  out: GridAssignment[]
): void {
  const cols = colEnd - colStart;
  const rows = rowEnd - rowStart;

  if (cols === 1 && rows === 1) {
    const item = items[0];
    if (item?.post) out.push({ id: item.post.id, col: colStart, row: rowStart });
    return;
  }

  if (cols >= rows) {
    const sorted = [...items].sort((a, b) => a.sortX - b.sortX);
    const leftCols = Math.min(cols - 1, Math.max(1, Math.round(cols / 2)));
    const leftCount = leftCols * rows;
    partition(sorted.slice(0, leftCount), colStart, colStart + leftCols, rowStart, rowEnd, out);
    partition(sorted.slice(leftCount), colStart + leftCols, colEnd, rowStart, rowEnd, out);
  } else {
    const sorted = [...items].sort((a, b) => a.sortY - b.sortY);
    const topRows = Math.min(rows - 1, Math.max(1, Math.round(rows / 2)));
    const topCount = topRows * cols;
    partition(sorted.slice(0, topCount), colStart, colEnd, rowStart, rowStart + topRows, out);
    partition(sorted.slice(topCount), colStart, colEnd, rowStart + topRows, rowEnd, out);
  }
}
