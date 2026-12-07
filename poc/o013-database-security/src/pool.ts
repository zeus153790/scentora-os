import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Pool, type PoolConfig } from "pg";

const supabaseCaPath = fileURLToPath(new URL("../certs/supabase-ca.crt", import.meta.url));

/**
 * The intended deployment target is the Node.js runtime, not Edge Runtime.
 * A serverless deployment uses Supabase's shared Transaction pooler; a small
 * per-instance pool avoids opening a connection for every query.
 */
export interface RuntimePoolOptions {
  readonly applicationName?: string;
  readonly connectionTimeoutMillis?: number;
}

export function createRuntimePool(
  connectionString: string,
  max = 2,
  options: RuntimePoolOptions = {},
): Pool {
  return new Pool(createRuntimePoolConfig(connectionString, max, options));
}

export function createRuntimePoolConfig(
  connectionString: string,
  max = 2,
  options: RuntimePoolOptions = {},
): PoolConfig {
  const target = new URL(connectionString);
  const isRemote = !["localhost", "127.0.0.1", "::1"].includes(target.hostname);

  return {
    connectionString,
    max,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: options.connectionTimeoutMillis ?? 5_000,
    allowExitOnIdle: true,
    application_name: options.applicationName ?? "scentora-o013-poc",
    ssl: isRemote ? { ca: readFileSync(supabaseCaPath, "utf8"), rejectUnauthorized: true } : undefined,
  };
}
