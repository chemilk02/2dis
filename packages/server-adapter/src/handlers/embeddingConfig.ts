import type { Pool, RowDataPacket, ResultSetHeader } from "mysql2/promise";
import type { EmbeddingConfig, EmbeddingMode, MergeStrategy } from "@chemilk02/shared";

interface ConfigRow extends RowDataPacket {
  config_version: number;
  mode: EmbeddingMode;
  model_id: string;
  merge_strategy: MergeStrategy;
}

interface ColumnRow extends RowDataPacket {
  column_name: string;
  weight: number;
}

/** 02-api-spec.md `GET /api/embedding-config` */
export async function getActiveEmbeddingConfig(pool: Pool): Promise<EmbeddingConfig | null> {
  const [configRows] = await pool.query<ConfigRow[]>(
    `SELECT config_version, mode, model_id, merge_strategy FROM embedding_config WHERE is_active = TRUE LIMIT 1`
  );
  if (configRows.length === 0) return null;
  const config = configRows[0];

  const [columnRows] = await pool.query<ColumnRow[]>(
    `SELECT column_name, weight FROM embedding_config_columns WHERE config_version = ? ORDER BY order_index`,
    [config.config_version]
  );

  return {
    configVersion: config.config_version,
    mode: config.mode,
    modelId: config.model_id,
    mergeStrategy: config.merge_strategy,
    columns: columnRows.map((c) => ({ name: c.column_name, weight: c.weight })),
  };
}

export interface SetEmbeddingConfigInput {
  mode: EmbeddingMode;
  modelId: string;
  mergeStrategy: MergeStrategy;
  columns: { name: string; weight: number }[];
}

/**
 * 02-api-spec.md `PUT /api/embedding-config` / FR-1.3: 새 config_version을 발급하고
 * 기존 활성 설정을 비활성화한다. indexer는 이 새 버전을 기준으로 재인덱싱 대상을 판단한다.
 */
export async function setEmbeddingConfig(pool: Pool, input: SetEmbeddingConfigInput): Promise<number> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query(`UPDATE embedding_config SET is_active = FALSE WHERE is_active = TRUE`);
    const [result] = await connection.query<ResultSetHeader>(
      `INSERT INTO embedding_config (mode, model_id, merge_strategy, is_active) VALUES (?, ?, ?, TRUE)`,
      [input.mode, input.modelId, input.mergeStrategy]
    );
    const configVersion = result.insertId;

    for (let i = 0; i < input.columns.length; i++) {
      const col = input.columns[i];
      await connection.query(
        `INSERT INTO embedding_config_columns (config_version, column_name, weight, order_index) VALUES (?, ?, ?, ?)`,
        [configVersion, col.name, col.weight, i]
      );
    }

    await connection.commit();
    return configVersion;
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}
