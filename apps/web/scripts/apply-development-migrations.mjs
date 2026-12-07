import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const developmentProjectRef = "gmgvcugigtvvbtjserzq";
const requiredConfirmation = "--confirm-scentora-os-dev";
const applicationRoot = fileURLToPath(new URL("..", import.meta.url));
const repositoryRoot = resolve(applicationRoot, "../..");
const migrationsDirectory = join(repositoryRoot, "supabase", "migrations");

if (!process.argv.includes(requiredConfirmation)) {
  throw new Error(
    `This applies version-controlled migrations only to scentora-os-dev. Re-run with ${requiredConfirmation}.`,
  );
}

const linkedProjectRef = readFileSync(
  join(repositoryRoot, "supabase", ".temp", "project-ref"),
  "utf8",
).trim();

if (linkedProjectRef !== developmentProjectRef) {
  throw new Error("The local Supabase CLI link is not scentora-os-dev; refusing to migrate.");
}

const journal = JSON.parse(
  readFileSync(join(migrationsDirectory, "meta", "_journal.json"), "utf8"),
);
const trackingState = getMigrationTrackingState();

if (trackingState.appSchemaExists && !trackingState.trackerExists) {
  throw new Error(
    "The development database has an app schema without Drizzle migration history; refusing to infer its state.",
  );
}

const temporaryDirectory = mkdtempSync(join(tmpdir(), "scentora-development-migrations-"));

try {
  for (const entry of journal.entries) {
    if (trackingState.appliedTimestamps.has(entry.when)) {
      continue;
    }

    const migrationPath = join(migrationsDirectory, `${entry.tag}.sql`);
    const migrationSql = readFileSync(migrationPath, "utf8");
    const migrationHash = createHash("sha256").update(migrationSql).digest("hex");
    const transactionPath = join(temporaryDirectory, `${entry.tag}.sql`);
    const transactionSql = `BEGIN;\n${migrationSql}\nCREATE SCHEMA IF NOT EXISTS drizzle;\nCREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint);\nINSERT INTO drizzle.__drizzle_migrations (hash, created_at)\nSELECT '${migrationHash}', ${entry.when}\nWHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = ${entry.when});\nCOMMIT;\n`;

    writeFileSync(transactionPath, transactionSql, { encoding: "utf8", mode: 0o600 });
    runSupabaseQuery([
      "db",
      "query",
      `--remote=${developmentProjectRef}`,
      "--file",
      transactionPath,
      "--yes",
    ]);
  }
} finally {
  rmSync(temporaryDirectory, { force: true, recursive: true });
}

process.stdout.write("Development migrations applied to scentora-os-dev.\n");

function runSupabaseQuery(argumentsList) {
  execFileSync("supabase", argumentsList, {
    cwd: repositoryRoot,
    env: process.env,
    stdio: "inherit",
  });
}

function getMigrationTrackingState() {
  const state = readRemoteJson(
    "SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'app') AS app_schema_exists, to_regclass('drizzle.__drizzle_migrations') IS NOT NULL AS tracker_exists;",
  );
  const stateRow = state.rows?.[0];

  if (
    !stateRow ||
    typeof stateRow.app_schema_exists !== "boolean" ||
    typeof stateRow.tracker_exists !== "boolean"
  ) {
    throw new Error("Could not verify development migration state; refusing to migrate.");
  }

  if (!stateRow.tracker_exists) {
    return {
      appSchemaExists: stateRow.app_schema_exists,
      appliedTimestamps: new Set(),
      trackerExists: false,
    };
  }

  const migrations = readRemoteJson(
    "SELECT created_at FROM drizzle.__drizzle_migrations ORDER BY created_at;",
  );
  const timestamps = new Set(
    (migrations.rows ?? []).flatMap((row) =>
      typeof row.created_at === "number" ? [row.created_at] : [],
    ),
  );

  return {
    appSchemaExists: stateRow.app_schema_exists,
    appliedTimestamps: timestamps,
    trackerExists: true,
  };
}

function readRemoteJson(query) {
  const output = execFileSync(
    "supabase",
    ["db", "query", `--remote=${developmentProjectRef}`, "--read-only", "--output", "json", query],
    {
      cwd: repositoryRoot,
      encoding: "utf8",
      env: process.env,
    },
  );
  const jsonStart = output.indexOf("{\n");

  if (jsonStart < 0) {
    throw new Error("The Supabase CLI did not return a structured query result.");
  }

  return JSON.parse(output.slice(jsonStart));
}
