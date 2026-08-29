import { createHash } from "crypto";
import type { EmbeddingColumnConfig } from "@chemilk02/shared";

/**
 * 임베딩 대상 컬럼 값들을 순서 고정 후 해시화한다.
 * FR-2.1: 이 해시가 posts.content_hash와 다르면 재임베딩 대상으로 선별한다.
 */
export function computeContentHash(
  row: Record<string, string | null | undefined>,
  columns: EmbeddingColumnConfig[]
): string {
  const ordered = [...columns]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((col) => `${col.name}=${row[col.name] ?? ""}`)
    .join("");
  return createHash("sha256").update(ordered, "utf8").digest("hex");
}
