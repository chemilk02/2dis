import type { Pool } from "mysql2/promise";
import type { EmbeddingConfig } from "@chemilk02/shared";
import type { EmbeddingProvider } from "./embedding/EmbeddingProvider";
import { embedRows, type PostRow } from "./embedding/embedRows";
import { computeContentHash } from "./hashing";
import { fetchCandidateRows, upsertPostPosition, updatePositionOnly } from "./db/postsRepo";
import { fitProjection, UmapProjector } from "./projection/umapProjector";
import type { VectorCache } from "./cache/FileVectorCache";

export interface IndexingJobDeps {
  pool: Pool;
  provider: EmbeddingProvider;
  config: EmbeddingConfig;
  vectorCache: VectorCache;
  batchSize?: number;
  /** 배포별 "공개 게시글" 정의(예: status='published')를 재임베딩 대상 조회에 반영한다. */
  additionalWhere?: string;
}

export interface IndexingJobResult {
  processed: number;
  failed: number;
}

function chunk<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) result.push(items.slice(i, i + size));
  return result;
}

/**
 * FR-2.1~FR-2.4: 신규/변경 게시글을 찾아 임베딩하고, 기존 코퍼스 투영에 근사 배치(transform)한 뒤
 * DB에 좌표를 반영한다. 실패한 배치는 건너뛰고 다음 실행에서 재시도된다 (FR-2.5).
 */
export async function runIndexingJob(deps: IndexingJobDeps): Promise<IndexingJobResult> {
  const candidates = await fetchCandidateRows(deps.pool, deps.config, 500, deps.additionalWhere);
  if (candidates.length === 0) return { processed: 0, failed: 0 };

  const hashById = new Map<string, string>();
  const newVectorsById = new Map<string, number[]>();
  let failed = 0;

  for (const batch of chunk(candidates, deps.batchSize ?? 64)) {
    try {
      const rows = batch as unknown as PostRow[];
      const vectors = await embedRows(rows, deps.config, deps.provider);
      rows.forEach((row, i) => {
        const id = String(row.id);
        hashById.set(id, computeContentHash(row as Record<string, string>, deps.config.columns));
        newVectorsById.set(id, vectors[i]);
      });
    } catch (err) {
      failed += batch.length;
      console.error(`[indexer] embedding batch failed: ${(err as Error).message}`);
    }
  }

  if (newVectorsById.size === 0) return { processed: 0, failed };

  const existingVectors = await deps.vectorCache.getAll();
  const coordinatesById =
    existingVectors.size === 0
      ? fitProjection(newVectorsById)
      : projectAgainstExisting(existingVectors, newVectorsById);

  for (const [id, coord] of coordinatesById) {
    await upsertPostPosition(deps.pool, id, coord.x, coord.y, deps.config.configVersion, hashById.get(id)!);
  }
  await deps.vectorCache.setMany(newVectorsById);

  return { processed: newVectorsById.size, failed };
}

function projectAgainstExisting(
  existingVectors: Map<string, number[]>,
  newVectorsById: Map<string, number[]>
) {
  const projector = new UmapProjector();
  projector.fit([...existingVectors.values()]);
  const newIds = [...newVectorsById.keys()];
  const transformed = projector.transform(newIds.map((id) => newVectorsById.get(id)!));
  return new Map(newIds.map((id, i) => [id, transformed[i]]));
}

/**
 * FR-2.3 주기 재학습: 캐시된 전체 코퍼스 벡터로 좌표를 다시 계산해 전체 게시글 좌표를 갱신한다.
 * content_hash/position_version은 변경하지 않는다 (임베딩 자체는 그대로이므로).
 */
export async function runFullReprojection(
  deps: Pick<IndexingJobDeps, "pool" | "vectorCache">
): Promise<number> {
  const allVectors = await deps.vectorCache.getAll();
  if (allVectors.size === 0) return 0;

  const coordinatesById = fitProjection(allVectors);
  for (const [id, coord] of coordinatesById) {
    await updatePositionOnly(deps.pool, id, coord.x, coord.y);
  }
  return coordinatesById.size;
}
