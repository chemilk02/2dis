import mysql, { type Pool } from "mysql2/promise";

export interface MysqlConnectionOptions {
  host: string;
  port?: number;
  user: string;
  password: string;
  database: string;
  connectionLimit?: number;
}

export function createPool(options: MysqlConnectionOptions): Pool {
  return mysql.createPool({
    host: options.host,
    port: options.port ?? 3306,
    user: options.user,
    password: options.password,
    database: options.database,
    connectionLimit: options.connectionLimit ?? 10,
  });
}
