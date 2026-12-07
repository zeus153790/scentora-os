import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";

const databaseSuperuser = "scentora_test_admin";
const databaseName = "scentora_app_local";
const dataDirectory = mkdtempSync(join(tmpdir(), "scentora-os-postgres-"));
const port = await findAvailablePort();
const databaseUrl = `postgresql://${databaseSuperuser}@127.0.0.1:${port}/${databaseName}`;
let serverStarted = false;

try {
  run("initdb", [
    "--auth=trust",
    "--no-locale",
    "--username",
    databaseSuperuser,
    "-D",
    dataDirectory,
  ]);
  run("pg_ctl", ["-D", dataDirectory, "-o", `-h 127.0.0.1 -p ${port}`, "-w", "start"]);
  serverStarted = true;
  run("createdb", [
    "--host",
    "127.0.0.1",
    "--port",
    String(port),
    "--username",
    databaseSuperuser,
    databaseName,
  ]);
  run("psql", [
    databaseUrl,
    "--set",
    "ON_ERROR_STOP=1",
    "--file",
    "scripts/sql/local-supabase-auth-fixture.sql",
  ]);
  run(process.execPath, ["node_modules/drizzle-kit/bin.cjs", "migrate"], {
    DATABASE_URL: databaseUrl,
  });
  run(
    process.execPath,
    [
      "node_modules/vitest/vitest.mjs",
      "run",
      "src/modules/access/infrastructure/database/access-foundation.integration.test.ts",
      "src/modules/access/infrastructure/database/local-application-runtime.integration.test.ts",
      "src/modules/catalog/infrastructure/database/catalog-foundation.integration.test.ts",
      "--no-file-parallelism",
    ],
    { TEST_DATABASE_URL: databaseUrl },
  );
} finally {
  if (serverStarted) {
    spawnSync("pg_ctl", ["-D", dataDirectory, "-m", "immediate", "stop"], { stdio: "inherit" });
  }

  rmSync(dataDirectory, { force: true, recursive: true });
}

function run(command, argumentsList, additionalEnvironment = {}) {
  execFileSync(command, argumentsList, {
    env: { ...process.env, ...additionalEnvironment },
    stdio: "inherit",
  });
}

function findAvailablePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();

    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();

      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Could not reserve a TCP port for the local PostgreSQL test cluster"));
        return;
      }

      server.close((error) => (error ? reject(error) : resolve(address.port)));
    });
  });
}
