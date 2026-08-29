#!/usr/bin/env node
import { STANDARD_EMBEDDING_CONFIG } from "@chemilk02/shared";
import { createPool } from "./db/mysql";
import { KureV1Provider } from "./embedding/providers/KureV1Provider";
import { FileVectorCache } from "./cache/FileVectorCache";
import { runIndexingJob, runFullReprojection } from "./runIndexer";

async function main() {
  const pool = createPool({
    host: process.env.MYSQL_HOST ?? "localhost",
    port: process.env.MYSQL_PORT ? Number(process.env.MYSQL_PORT) : undefined,
    user: process.env.MYSQL_USER ?? "root",
    password: process.env.MYSQL_PASSWORD ?? "",
    database: process.env.MYSQL_DATABASE ?? "app",
  });

  const config = {
    ...STANDARD_EMBEDDING_CONFIG,
    configVersion: Number(process.env.EMBEDDING_CONFIG_VERSION ?? 1),
  };
  const provider = new KureV1Provider(process.env.KURE_MODEL_REPO);
  const vectorCache = new FileVectorCache(process.env.VECTOR_CACHE_PATH ?? ".2dis-cache/vectors.json");

  try {
    if (process.argv.includes("--reproject")) {
      const count = await runFullReprojection({ pool, vectorCache });
      console.log(`[indexer] full reprojection updated ${count} posts`);
      return;
    }

    const result = await runIndexingJob({ pool, provider, config, vectorCache });
    console.log(`[indexer] processed=${result.processed} failed=${result.failed}`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
