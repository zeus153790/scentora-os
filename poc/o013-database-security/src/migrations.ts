import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import {
  assertFreshMigrationAllowed,
  assertMutationAllowed,
  requireAdminDatabaseUrl,
} from "./config.js";
import { createRuntimePool } from "./pool.js";

const moduleDirectory = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(moduleDirectory, "..", "migrations", "0001_o013_security_poc.sql");
const dataApiPolicyMigrationPath = join(moduleDirectory, "..", "migrations", "0003_o013_data_api_policy.sql");

export async function applyPocMigration(): Promise<void> {
  const environment = process.env;
  assertMutationAllowed();
  assertFreshMigrationAllowed();
  const connectionString = requireAdminDatabaseUrl();
  const migration = await readFile(migrationPath, "utf8");
  const pool = createRuntimePool(connectionString, 1);

  try {
    await pool.query(migration);
  } finally {
    await pool.end();
  }
}

export async function applyDataApiPolicyMigration(): Promise<void> {
  assertMutationAllowed();
  const connectionString = requireAdminDatabaseUrl();
  const migration = await readFile(dataApiPolicyMigrationPath, "utf8");
  const pool = createRuntimePool(connectionString, 1);

  try {
    await pool.query(migration);
  } finally {
    await pool.end();
  }
}

export async function resetPocSchema(): Promise<void> {
  assertMutationAllowed();
  const connectionString = requireAdminDatabaseUrl();
  const target = new URL(connectionString);
  const isLocal = ["localhost", "127.0.0.1", "::1"].includes(target.hostname);
  if (!isLocal || target.pathname !== "/scentora_o013_poc") {
    throw new Error("Reset is intentionally limited to the local scentora_o013_poc database.");
  }
  const client = new Client({ connectionString });

  await client.connect();
  try {
    await client.query("DROP SCHEMA IF EXISTS o013_poc CASCADE");
  } finally {
    await client.end();
  }

  await applyPocMigration();
}
