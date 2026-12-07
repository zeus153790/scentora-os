import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const developmentProjectRef = "gmgvcugigtvvbtjserzq";
const expectedVercelProjectId = "prj_fgcFhL2haFlVnRWN00K9GS4S4Jvs";
const requiredConfirmation = "--confirm-scentora-os-dev";
const applicationRoot = fileURLToPath(new URL("..", import.meta.url));
const repositoryRoot = resolve(applicationRoot, "../..");
const environmentPath = join(applicationRoot, ".env.development.local");

if (!process.argv.includes(requiredConfirmation)) {
  throw new Error(
    `This configures only scentora-os-dev and the Preview scope of Vercel project scentora-os. Re-run with ${requiredConfirmation}.`,
  );
}

assertSupabaseTarget();
assertVercelTarget();
assertDevelopmentFoundation();

const poolerHost = readPoolerHost();
const publishableKey = readDevelopmentPublishableKey();
const certificate = readFileSync(
  join(repositoryRoot, "verification", "o013-database-security", "certs", "supabase-ca.crt"),
  "utf8",
).trim();

if (!certificate.includes("BEGIN CERTIFICATE")) {
  throw new Error(
    "The approved Supabase CA certificate is unavailable; refusing to configure TLS.",
  );
}

const currentEnvironment = readEnvironmentFile(environmentPath);
const databasePassword = reuseOrCreateDatabasePassword(currentEnvironment.get("DATABASE_URL"));
const ownerBootstrapToken = reusableSecret(
  currentEnvironment.get("SCENTORA_OWNER_BOOTSTRAP_TOKEN"),
);
const runtimeUrl = createRuntimeUrl(poolerHost, databasePassword);
const environment = new Map([
  ["SCENTORA_DEVELOPMENT_APP_MODE", "true"],
  ["DATABASE_URL", runtimeUrl],
  ["DATABASE_CA_CERTIFICATE", Buffer.from(certificate, "utf8").toString("base64")],
  ["NEXT_PUBLIC_SUPABASE_URL", `https://${developmentProjectRef}.supabase.co`],
  ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", publishableKey],
  ["SCENTORA_OWNER_BOOTSTRAP_TOKEN", ownerBootstrapToken],
]);

await setPrivateStaffAuthConfiguration();
provisionRuntimePassword(databasePassword);
writeEnvironmentFile(currentEnvironment, environment);
configurePreviewEnvironment(environment);

process.stdout.write(
  "Development runtime configured for scentora-os-dev and the Preview scope of scentora-os. No credential values were printed.\n",
);

function assertSupabaseTarget() {
  const projectRefPath = join(repositoryRoot, "supabase", ".temp", "project-ref");
  const linkedProjectRef = existsSync(projectRefPath)
    ? readFileSync(projectRefPath, "utf8").trim()
    : undefined;

  if (linkedProjectRef !== developmentProjectRef) {
    throw new Error("The local Supabase CLI link is not scentora-os-dev; refusing to configure.");
  }
}

function assertVercelTarget() {
  const repositoryMetadataPath = join(applicationRoot, ".vercel", "repo.json");

  if (!existsSync(repositoryMetadataPath)) {
    throw new Error(
      "The repository is not linked to Vercel project scentora-os; refusing to configure.",
    );
  }

  const metadata = JSON.parse(readFileSync(repositoryMetadataPath, "utf8"));
  const matchedProject = metadata.projects?.find(
    (project) => project.id === expectedVercelProjectId && project.name === "scentora-os",
  );

  if (!matchedProject) {
    throw new Error("The repository link is not the approved Vercel scentora-os project.");
  }
}

function assertDevelopmentFoundation() {
  const state = readRemoteJson(`
    SELECT
      (SELECT count(*)::integer FROM drizzle.__drizzle_migrations) AS migration_count,
      EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'scentora_app_login') AS login_role_exists,
      EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'scentora_app_runtime') AS runtime_role_exists,
      EXISTS (
        SELECT 1
        FROM pg_auth_members AS membership
        JOIN pg_roles AS parent_role ON parent_role.oid = membership.roleid
        JOIN pg_roles AS member_role ON member_role.oid = membership.member
        WHERE parent_role.rolname = 'scentora_app_runtime'
          AND member_role.rolname = 'scentora_app_login'
          AND membership.inherit_option = false
          AND membership.set_option = true
          AND membership.admin_option = false
      ) AS controlled_runtime_membership;
  `);
  const row = state.rows?.[0];

  if (
    !row ||
    row.migration_count !== 4 ||
    row.login_role_exists !== true ||
    row.runtime_role_exists !== true ||
    row.controlled_runtime_membership !== true
  ) {
    throw new Error(
      "The verified development foundation is incomplete; refusing to provision runtime access.",
    );
  }
}

function readPoolerHost() {
  const poolerMetadataPath = join(repositoryRoot, "supabase", ".temp", "pooler-url");

  if (!existsSync(poolerMetadataPath)) {
    throw new Error(
      "Supabase pooler metadata is missing; re-link the approved development project first.",
    );
  }

  const poolerUrl = new URL(readFileSync(poolerMetadataPath, "utf8").trim());

  if (!poolerUrl.hostname.endsWith(".pooler.supabase.com")) {
    throw new Error("The Supabase pooler host is not recognized; refusing to configure.");
  }

  return poolerUrl.hostname;
}

function readDevelopmentPublishableKey() {
  const output = run("supabase", [
    "projects",
    "api-keys",
    `--remote=${developmentProjectRef}`,
    "--output",
    "json",
  ]);
  const payload = parseFirstJsonValue(output);

  if (!payload) {
    throw new Error("Supabase did not return API-key metadata; refusing to configure.");
  }

  const keys = Array.isArray(payload) ? payload : (payload.api_keys ?? payload.keys ?? []);
  const publishableKey = keys.find(
    (key) => key.type === "publishable" || key.name?.toLowerCase().includes("publishable"),
  )?.api_key;

  if (typeof publishableKey !== "string" || publishableKey.length < 20) {
    throw new Error("Supabase publishable key metadata is missing; refusing to configure.");
  }

  return publishableKey;
}

function provisionRuntimePassword(databasePassword) {
  const temporaryDirectory = mkdtempSync(join(tmpdir(), "scentora-development-runtime-"));
  const queryPath = join(temporaryDirectory, "provision-runtime-password.sql");

  try {
    writeFileSync(queryPath, `ALTER ROLE scentora_app_login PASSWORD '${databasePassword}';\n`, {
      encoding: "utf8",
      mode: 0o600,
    });
    run("supabase", [
      "db",
      "query",
      `--remote=${developmentProjectRef}`,
      "--file",
      queryPath,
      "--yes",
    ]);
  } finally {
    rmSync(temporaryDirectory, { force: true, recursive: true });
  }
}

function setPrivateStaffAuthConfiguration() {
  const accessToken = readSupabaseManagementToken();

  if (accessToken.length === 0) {
    throw new Error(
      "A Supabase management token is required to disable public sign-up. Run supabase login, then re-run configuration.",
    );
  }

  const authEndpoint = `https://api.supabase.com/v1/projects/${developmentProjectRef}/config/auth`;
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
  };
  const currentResponse = fetch(authEndpoint, { headers });

  return currentResponse.then(async (response) => {
    if (!response.ok) {
      throw new Error(
        "Could not inspect the development Auth configuration; refusing to change it.",
      );
    }

    const currentConfiguration = await response.json();

    if (currentConfiguration.disable_signup === true) {
      return;
    }

    const updateResponse = await fetch(authEndpoint, {
      body: JSON.stringify({ disable_signup: true }),
      headers,
      method: "PATCH",
    });

    if (!updateResponse.ok) {
      throw new Error("Could not disable public sign-up for development Auth.");
    }
  });
}

function readSupabaseManagementToken() {
  const accessTokenPath = join(homedir(), ".supabase", "access-token");
  const fileToken = existsSync(accessTokenPath) ? readFileSync(accessTokenPath, "utf8").trim() : "";

  if (typeof process.env.SUPABASE_ACCESS_TOKEN === "string") {
    return process.env.SUPABASE_ACCESS_TOKEN;
  }

  if (fileToken.length > 0) {
    return fileToken;
  }

  if (process.platform !== "darwin") {
    return "";
  }

  try {
    // Supabase CLI v3 stores its authenticated user-scoped token in the
    // macOS Keychain rather than a readable file. Keep it in memory only.
    return execFileSync(
      "security",
      ["find-generic-password", "-s", "Supabase CLI", "-a", "supabase", "-w"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
  } catch {
    return "";
  }
}

function configurePreviewEnvironment(environment) {
  for (const [key, value] of environment) {
    const isPublicConfiguration = key.startsWith("NEXT_PUBLIC_");
    run(
      "vercel",
      [
        "env",
        "add",
        key,
        "preview",
        "--force",
        "--yes",
        ...(isPublicConfiguration ? ["--no-sensitive"] : []),
      ],
      value,
    );
  }
}

function readEnvironmentFile(path) {
  if (!existsSync(path)) {
    return new Map();
  }

  const entries = new Map();

  for (const line of readFileSync(path, "utf8").split("\n")) {
    const separator = line.indexOf("=");

    if (separator > 0 && !line.startsWith("#")) {
      entries.set(line.slice(0, separator), line.slice(separator + 1));
    }
  }

  return entries;
}

function writeEnvironmentFile(existing, updates) {
  for (const [key, value] of updates) {
    existing.set(key, value);
  }

  const serialized = [...existing].map(([key, value]) => `${key}=${value}`).join("\n");
  writeFileSync(environmentPath, `${serialized}\n`, { encoding: "utf8", mode: 0o600 });
}

function reusableSecret(existingValue) {
  return typeof existingValue === "string" && existingValue.length >= 32
    ? existingValue
    : randomBytes(32).toString("base64url");
}

function reuseOrCreateDatabasePassword(databaseUrl) {
  if (typeof databaseUrl === "string") {
    try {
      const url = new URL(databaseUrl);

      if (
        url.username === `scentora_app_login.${developmentProjectRef}` &&
        url.hostname.endsWith(".pooler.supabase.com") &&
        url.port === "6543" &&
        url.pathname === "/postgres" &&
        url.password.length >= 32
      ) {
        return url.password;
      }
    } catch {
      // A malformed ignored local file is replaced only with the narrowly
      // scoped development runtime values written below.
    }
  }

  return randomBytes(32).toString("base64url");
}

function createRuntimeUrl(poolerHost, databasePassword) {
  const username = `scentora_app_login.${developmentProjectRef}`;
  return `postgresql://${username}:${encodeURIComponent(databasePassword)}@${poolerHost}:6543/postgres`;
}

function readRemoteJson(query) {
  const output = run("supabase", [
    "db",
    "query",
    `--remote=${developmentProjectRef}`,
    "--read-only",
    "--output",
    "json",
    query,
  ]);
  const payload = parseFirstJsonValue(output);

  if (!payload || Array.isArray(payload)) {
    throw new Error("The Supabase CLI did not return structured query data.");
  }

  return payload;
}

function parseFirstJsonValue(output) {
  const starts = [output.indexOf("{\n"), output.indexOf("[\n")].filter((position) => position >= 0);
  const start = Math.min(...starts);

  if (!Number.isFinite(start)) {
    return undefined;
  }

  const opening = output[start];
  const closing = opening === "{" ? "}" : "]";
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = start; index < output.length; index += 1) {
    const character = output[index];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (character === "\\") {
        escaped = true;
      } else if (character === '"') {
        inString = false;
      }
      continue;
    }

    if (character === '"') {
      inString = true;
    } else if (character === opening) {
      depth += 1;
    } else if (character === closing) {
      depth -= 1;
      if (depth === 0) {
        return JSON.parse(output.slice(start, index + 1));
      }
    }
  }

  return undefined;
}

function run(command, argumentsList, input) {
  try {
    return execFileSync(command, argumentsList, {
      cwd: command === "vercel" ? applicationRoot : repositoryRoot,
      encoding: "utf8",
      env: process.env,
      input,
      stdio: [input === undefined ? "pipe" : "pipe", "pipe", "pipe"],
    });
  } catch {
    throw new Error(
      `The required ${command} command did not complete safely; no credential values were printed.`,
    );
  }
}
