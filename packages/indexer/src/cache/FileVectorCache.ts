import { readFile, writeFile, mkdir } from "fs/promises";
import { dirname } from "path";

export interface VectorCache {
  getAll(): Promise<Map<string, number[]>>;
  setMany(entries: Map<string, number[]>): Promise<void>;
}

/**
 * 03-db-requirements.md 7절: 원본 임베딩 벡터는 재투영용으로만 필요하므로 MySQL에는 저장하지 않고
 * 로컬에 캐시한다. UMAP fit/transform이 전체 코퍼스 벡터를 필요로 하기 때문에 이 캐시가 필요하다.
 * 대규모 배포 시에는 이 인터페이스를 구현한 별도 스토어(Redis, 파일 샤딩 등)로 교체하면 된다.
 */
export class FileVectorCache implements VectorCache {
  constructor(private readonly filePath: string) {}

  async getAll(): Promise<Map<string, number[]>> {
    try {
      const raw = await readFile(this.filePath, "utf8");
      const obj = JSON.parse(raw) as Record<string, number[]>;
      return new Map(Object.entries(obj));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return new Map();
      throw err;
    }
  }

  async setMany(entries: Map<string, number[]>): Promise<void> {
    if (entries.size === 0) return;
    const existing = await this.getAll();
    for (const [id, vector] of entries) existing.set(id, vector);
    await mkdir(dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, JSON.stringify(Object.fromEntries(existing)), "utf8");
  }
}
