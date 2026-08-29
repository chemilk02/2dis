import type { Pool } from "mysql2/promise";
import { getActiveEmbeddingConfig } from "./embeddingConfig";

export interface HealthResponse {
  status: "ok";
  activeConfigVersion: number | null;
}

/** 02-api-spec.md `GET /api/health` */
export async function getHealth(pool: Pool): Promise<HealthResponse> {
  const config = await getActiveEmbeddingConfig(pool);
  return { status: "ok", activeConfigVersion: config?.configVersion ?? null };
}
