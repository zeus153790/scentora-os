import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdir, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { Pool } from "pg";

const requiredConfirmation = "--confirm-local-only";
const localDatabaseName = "scentora_app_local";
const localAdminRole = "scentora_local_admin";
const localRuntimeRole = "scentora_app_login";
const knownNonLocalProjectRefs = new Set(["ealodyrihetjeolwfwgz", "gmgvcugigtvvbtjserzq"]);
const projectRoot = process.cwd();
const dataDirectory = resolve(projectRoot, ".local", "scentora-app-postgres");
const environmentPath = resolve(projectRoot, ".env.local");
const adminPasswordPath = resolve(projectRoot, ".local", "scentora-app-admin-password");

if (!process.argv.includes(requiredConfirmation)) {
  throw new Error(
    `This command only provisions a loopback development database. Re-run with ${requiredConfirmation}.`,
  );
}

const localPort = parseLocalPort(process.env.SCENTORA_LOCAL_DATABASE_PORT ?? "55432");
const supabaseUrl = requireIsolatedSupabaseUrl(process.env.SCENTORA_LOCAL_SUPABASE_URL);
const publishableKey = requireNonEmpty("SCENTORA_LOCAL_SUPABASE_PUBLISHABLE_KEY");
const adminPassword = readOrCreateAdminPassword();
const adminDatabaseUrl = `postgresql://${localAdminRole}@127.0.0.1:${localPort}/${localDatabaseName}`;
const adminCommandEnvironment = { PGPASSWORD: adminPassword };

await ensureLocalCluster();
await ensureLocalDatabase();
run(
  "psql",
  [
    adminDatabaseUrl,
    "--set",
    "ON_ERROR_STOP=1",
    "--file",
    "scripts/sql/local-supabase-auth-fixture.sql",
  ],
  adminCommandEnvironment,
);
run(process.execPath, ["node_modules/drizzle-kit/bin.cjs", "migrate"], {
  DATABASE_URL: adminDatabaseUrlWithPassword(),
});

const existingEnvironment = readEnvironmentFile();
const runtimePassword = existingRuntimePassword(existingEnvironment) ?? randomSecret();
const bootstrapToken = existingEnvironment.SCENTORA_OWNER_BOOTSTRAP_TOKEN ?? randomSecret();
await provisionRuntimePassword(runtimePassword);
writeEnvironmentFile({
  DATABASE_URL: `postgresql://${localRuntimeRole}:${encodeURIComponent(runtimePassword)}@127.0.0.1:${localPort}/${localDatabaseName}`,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKey,
  NEXT_PUBLIC_SUPABASE_URL: supabaseUrl.toString(),
  SCENTORA_LOCAL_APP_MODE: "true",
  SCENTORA_OWNER_BOOTSTRAP_TOKEN: bootstrapToken,
});

process.stdout.write(
  "Local application database initialized. The ignored .env.local file was updated without printing credentials.\n",
);

async function ensureLocalCluster() {
  await mkdir(resolve(projectRoot, ".local"), { recursive: true });

  if (!existsSync(resolve(dataDirectory, "PG_VERSION"))) {
    if (existsSync(dataDirectory) && (await stat(dataDirectory)).size > 0) {
      throw new Error(
        "The local PostgreSQL directory is incomplete; inspect it manually before retrying.",
      );
    }

    const passwordFile = resolve(projectRoot, ".local", ".scentora-initdb-password");
    writeFileSync(passwordFile, `${adminPassword}\n`, { encoding: "utf8", mode: 0o600 });
    try {
      run("initdb", [
        "--auth=scram-sha-256",
        "--no-locale",
        "--pwfile",
        passwordFile,
        "--username",
        localAdminRole,
        "-D",
        dataDirectory,
      ]);
    } finally {
      rmSync(passwordFile, { force: true });
    }
  }

  const status = spawnSync("pg_ctl", ["-D", dataDirectory, "status"], { stdio: "ignore" });
  if (status.status !== 0) {
    run("pg_ctl", ["-D", dataDirectory, "-o", `-h 127.0.0.1 -p ${localPort}`, "-w", "start"]);
  }
}

async function ensureLocalDatabase() {
  const maintenancePool = new Pool({
    connectionString: `postgresql://${localAdminRole}@127.0.0.1:${localPort}/postgres`,
    password: adminPassword,
  });

  try {
    const result = await maintenancePool.query("SELECT 1 FROM pg_database WHERE datname = $1", [
      localDatabaseName,
    ]);
    if (result.rowCount === 0) {
      run(
        "createdb",
        [
          "--host",
          "127.0.0.1",
          "--port",
          String(localPort),
          "--username",
          localAdminRole,
          localDatabaseName,
        ],
        adminCommandEnvironment,
      );
    }
  } finally {
    await maintenancePool.end();
  }
}

async function provisionRuntimePassword(password) {
  const pool = new Pool({ connectionString: adminDatabaseUrl, password: adminPassword });
  try {
    await pool.query(`ALTER ROLE ${localRuntimeRole} PASSWORD $1`, [password]);
  } finally {
    await pool.end();
  }
}

function readOrCreateAdminPassword() {
  if (existsSync(adminPasswordPath)) {
    const password = readFileSync(adminPasswordPath, "utf8").trim();
    if (password.length >= 32) return password;
    throw new Error("The local PostgreSQL admin credential file is invalid; inspect it manually.");
  }

  const password = randomSecret();
  writeFileSync(adminPasswordPath, `${password}\n`, { encoding: "utf8", mode: 0o600 });
  return password;
}

function adminDatabaseUrlWithPassword() {
  return `postgresql://${localAdminRole}:${encodeURIComponent(adminPassword)}@127.0.0.1:${localPort}/${localDatabaseName}`;
}

function readEnvironmentFile() {
  if (!existsSync(environmentPath)) return {};

  return Object.fromEntries(
    readFileSync(environmentPath, "utf8")
      .split(/\r?\n/u)
      .flatMap((line) => {
        const match = /^([A-Z0-9_]+)=(.*)$/u.exec(line);
        return match ? [[match[1], match[2]]] : [];
      }),
  );
}

function existingRuntimePassword(environment) {
  const databaseUrl = environment.DATABASE_URL;
  if (!databaseUrl) return undefined;

  try {
    const parsed = new URL(databaseUrl);
    return parsed.hostname === "127.0.0.1" &&
      parsed.pathname === `/${localDatabaseName}` &&
      parsed.username === localRuntimeRole &&
      parsed.password
      ? decodeURIComponent(parsed.password)
      : undefined;
  } catch {
    return undefined;
  }
}

function writeEnvironmentFile(nextValues) {
  const existing = existsSync(environmentPath) ? readFileSync(environmentPath, "utf8") : "";
  const retainedLines = existing
    .split(/\r?\n/u)
    .filter(
      (line) =>
        !/^(DATABASE_URL|NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY|NEXT_PUBLIC_SUPABASE_URL|SCENTORA_LOCAL_APP_MODE|SCENTORA_OWNER_BOOTSTRAP_TOKEN)=/u.test(
          line,
        ),
    );
  const output = [
    ...retainedLines.filter(Boolean),
    "# Generated for the isolated local Scentora application only. Do not commit.",
    ...Object.entries(nextValues).map(([key, value]) => `${key}=${value}`),
    "",
  ].join("\n");
  writeFileSync(environmentPath, output, { encoding: "utf8", mode: 0o600 });
}

function requireIsolatedSupabaseUrl(value) {
  const url = new URL(requireNonEmpty("SCENTORA_LOCAL_SUPABASE_URL", value));
  const projectReference = /^([a-z0-9]{20})\.supabase\.co$/u.exec(url.hostname)?.[1];

  if (
    url.protocol !== "https:" ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !projectReference ||
    knownNonLocalProjectRefs.has(projectReference)
  ) {
    throw new Error(
      "SCENTORA_LOCAL_SUPABASE_URL must identify a new isolated Supabase project, not the development or O-013 PoC project.",
    );
  }

  return url;
}

function requireNonEmpty(name, value = process.env[name]) {
  if (!value || value.trim().length < 20) {
    throw new Error(`${name} must be supplied through the local process environment.`);
  }

  return value.trim();
}

function parseLocalPort(value) {
  if (!/^\d{2,5}$/u.test(value))
    throw new Error("SCENTORA_LOCAL_DATABASE_PORT must be a valid TCP port.");
  const port = Number(value);
  if (port < 1024 || port > 65535)
    throw new Error("SCENTORA_LOCAL_DATABASE_PORT is outside the allowed range.");
  return port;
}

function randomSecret() {
  return randomBytes(32).toString("base64url");
}

function run(command, argumentsList, additionalEnvironment = {}) {
  execFileSync(command, argumentsList, {
    env: { ...process.env, ...additionalEnvironment },
    stdio: "inherit",
  });
}
