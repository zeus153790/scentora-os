import { z } from "zod";
import { roles } from "./constants.js";

const optionalUrl = z.string().url().optional().or(z.literal(""));
const optionalAccessToken = z.string().optional();
const requiredDataApiTokens = z.object({
  userAToken: z.string().min(20),
  userBToken: z.string().min(20),
  inactiveUserToken: z.string().min(20),
});

const environmentSchema = z.object({
  POC_ADMIN_DATABASE_URL: optionalUrl,
  POC_RUNTIME_DATABASE_URL: optionalUrl,
  POC_ALLOW_DATABASE_MUTATION: z.enum(["true", "false"]).default("false"),
  POC_REMOTE_POC_PROJECT_REF: z.string().trim().min(1).optional(),
  POC_ALLOW_REMOTE_POOLER_TEST: z.enum(["true", "false"]).default("false"),
  POC_ALLOW_FRESH_REMOTE_MIGRATION: z.enum(["true", "false"]).default("false"),
  POC_ALLOW_SYNTHETIC_AUTH_FIXTURES: z.enum(["true", "false"]).default("false"),
  POC_ALLOW_S15_PREVIEW_TEST: z.enum(["true", "false"]).default("false"),
  POC_RUN_S15_WITH_AUTH_FIXTURES: z.enum(["true", "false"]).default("false"),
  POC_S15_USE_VERCEL_CLI_BYPASS: z.enum(["true", "false"]).default("false"),
  POC_S15_PREVIEW_URL: optionalUrl,
  POC_S15_REPLACEMENT_PREVIEW_URL: optionalUrl,
  POC_S15_PREVIEW_TEST_SECRET: z.string().optional(),
  POC_S15_PRIOR_DEPLOYMENT_ID: z.string().trim().min(1).optional(),
  SUPABASE_URL: optionalUrl,
  SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  POC_USER_A_ACCESS_TOKEN: optionalAccessToken,
  POC_USER_B_ACCESS_TOKEN: optionalAccessToken,
  POC_INACTIVE_USER_ACCESS_TOKEN: optionalAccessToken,
});

export type PocEnvironment = z.infer<typeof environmentSchema>;

export function readPocEnvironment(input: NodeJS.ProcessEnv = process.env): PocEnvironment {
  return environmentSchema.parse(input);
}

export function requireAdminDatabaseUrl(environment = readPocEnvironment()): string {
  if (!environment.POC_ADMIN_DATABASE_URL) {
    throw new Error(
      "POC_ADMIN_DATABASE_URL is required. Use an isolated local database or approved remote PoC only.",
    );
  }

  assertIsolatedAdminTarget(environment.POC_ADMIN_DATABASE_URL, environment);
  return environment.POC_ADMIN_DATABASE_URL;
}

export function requireRuntimeDatabaseUrl(environment = readPocEnvironment()): string {
  if (!environment.POC_RUNTIME_DATABASE_URL) {
    throw new Error("POC_RUNTIME_DATABASE_URL is required for the runtime/pooler smoke test.");
  }

  assertIsolatedRuntimeTarget(environment.POC_RUNTIME_DATABASE_URL, environment);
  return environment.POC_RUNTIME_DATABASE_URL;
}

export function assertMutationAllowed(environment = readPocEnvironment()): void {
  if (environment.POC_ALLOW_DATABASE_MUTATION !== "true") {
    throw new Error(
      "Refusing mutation: set POC_ALLOW_DATABASE_MUTATION=true only for an isolated O-013 target.",
    );
  }
}

export function assertRemotePoolerTestAllowed(environment = readPocEnvironment()): void {
  if (environment.POC_ALLOW_REMOTE_POOLER_TEST !== "true") {
    throw new Error(
      "Refusing remote pooler test: set POC_ALLOW_REMOTE_POOLER_TEST=true for an approved isolated PoC project.",
    );
  }
}

export function requireDataApiSmokeInputs(environment = readPocEnvironment()): {
  url: string;
  publishableKey: string;
  userAToken: string;
  userBToken: string;
  inactiveUserToken: string;
} {
  const base = requireDataApiBaseInputs(environment);
  const tokens = requiredDataApiTokens.safeParse({
    userAToken: environment.POC_USER_A_ACCESS_TOKEN,
    userBToken: environment.POC_USER_B_ACCESS_TOKEN,
    inactiveUserToken: environment.POC_INACTIVE_USER_ACCESS_TOKEN,
  });
  if (!tokens.success) {
    throw new Error(
      "Synthetic A, B, and inactive-user access tokens are required for the Data API test.",
    );
  }
  return {
    ...base,
    userAToken: tokens.data.userAToken,
    userBToken: tokens.data.userBToken,
    inactiveUserToken: tokens.data.inactiveUserToken,
  };
}

export function requireSyntheticAuthFixtureInputs(environment = readPocEnvironment()): {
  url: string;
  publishableKey: string;
  adminDatabaseUrl: string;
} {
  if (environment.POC_ALLOW_SYNTHETIC_AUTH_FIXTURES !== "true") {
    throw new Error(
      "Refusing synthetic Auth-user creation: set POC_ALLOW_SYNTHETIC_AUTH_FIXTURES=true only for the approved isolated PoC project.",
    );
  }
  assertMutationAllowed(environment);
  return {
    ...requireDataApiBaseInputs(environment),
    adminDatabaseUrl: requireAdminDatabaseUrl(environment),
  };
}

export function requireS15PreviewInputs(environment = readPocEnvironment()): {
  previewUrl: string;
  replacementPreviewUrl?: string;
  previewTestSecret: string;
  projectRef: string;
  userAToken: string;
  userBToken: string;
  inactiveUserToken: string;
  priorDeploymentId?: string;
  useVercelCliBypass: boolean;
} {
  return {
    ...requireS15PreviewBaseInputs(environment),
    ...requireSyntheticAccessTokens(environment, "S-15 preview test"),
  };
}

export function requireS15PreviewFixtureInputs(environment = readPocEnvironment()): {
  previewUrl: string;
  replacementPreviewUrl?: string;
  previewTestSecret: string;
  projectRef: string;
  adminDatabaseUrl: string;
  publishableKey: string;
  useVercelCliBypass: boolean;
} {
  if (environment.POC_RUN_S15_WITH_AUTH_FIXTURES !== "true") {
    throw new Error(
      "Refusing fixture-backed S-15 preview test: set POC_RUN_S15_WITH_AUTH_FIXTURES=true only for the approved isolated preview.",
    );
  }
  const fixtureInputs = requireSyntheticAuthFixtureInputs(environment);
  return {
    ...requireS15PreviewBaseInputs(environment),
    adminDatabaseUrl: fixtureInputs.adminDatabaseUrl,
    publishableKey: fixtureInputs.publishableKey,
  };
}

function requireS15PreviewBaseInputs(environment: PocEnvironment): {
  previewUrl: string;
  replacementPreviewUrl?: string;
  previewTestSecret: string;
  projectRef: string;
  priorDeploymentId?: string;
  useVercelCliBypass: boolean;
} {
  if (environment.POC_ALLOW_S15_PREVIEW_TEST !== "true") {
    throw new Error(
      "Refusing S-15 preview test: set POC_ALLOW_S15_PREVIEW_TEST=true only for the approved isolated preview.",
    );
  }
  assertRemotePoolerTestAllowed(environment);

  const projectRef = requireIsolatedRemoteProjectRef(environment);
  if (!environment.POC_S15_PREVIEW_URL) {
    throw new Error("POC_S15_PREVIEW_URL is required for the S-15 preview test.");
  }
  if (
    !environment.POC_S15_PREVIEW_TEST_SECRET ||
    environment.POC_S15_PREVIEW_TEST_SECRET.length < 20
  ) {
    throw new Error(
      "A minimum-20-character POC_S15_PREVIEW_TEST_SECRET is required for the S-15 preview test.",
    );
  }

  const previewUrl = parseVercelPreviewUrl(environment.POC_S15_PREVIEW_URL, "POC_S15_PREVIEW_URL");
  const replacementPreviewUrl = environment.POC_S15_REPLACEMENT_PREVIEW_URL
    ? parseVercelPreviewUrl(
        environment.POC_S15_REPLACEMENT_PREVIEW_URL,
        "POC_S15_REPLACEMENT_PREVIEW_URL",
      )
    : undefined;

  return {
    previewUrl,
    replacementPreviewUrl,
    previewTestSecret: environment.POC_S15_PREVIEW_TEST_SECRET,
    projectRef,
    priorDeploymentId: environment.POC_S15_PRIOR_DEPLOYMENT_ID,
    useVercelCliBypass: environment.POC_S15_USE_VERCEL_CLI_BYPASS === "true",
  };
}

function parseVercelPreviewUrl(value: string, variableName: string): string {
  const previewUrl = new URL(value);
  if (
    previewUrl.protocol !== "https:" ||
    !previewUrl.hostname.endsWith(".vercel.app") ||
    previewUrl.pathname !== "/" ||
    previewUrl.search ||
    previewUrl.hash ||
    previewUrl.username ||
    previewUrl.password
  ) {
    throw new Error(
      `Refusing S-15 preview test: ${variableName} must be a root HTTPS *.vercel.app preview URL with no credentials, query, or fragment.`,
    );
  }

  return previewUrl.origin;
}

export function assertFreshMigrationAllowed(environment = readPocEnvironment()): void {
  const adminDatabaseUrl = requireAdminDatabaseUrl(environment);
  const target = new URL(adminDatabaseUrl);
  const isLocal = ["localhost", "127.0.0.1", "::1"].includes(target.hostname);

  if (!isLocal && environment.POC_ALLOW_FRESH_REMOTE_MIGRATION !== "true") {
    throw new Error(
      "Refusing fresh remote migration: set POC_ALLOW_FRESH_REMOTE_MIGRATION=true only after confirming the isolated PoC target is empty.",
    );
  }
}

function requireDataApiBaseInputs(environment: PocEnvironment): {
  url: string;
  publishableKey: string;
} {
  const projectRef = requireIsolatedRemoteProjectRef(environment);
  if (environment.POC_ALLOW_REMOTE_POOLER_TEST !== "true") {
    throw new Error(
      "Refusing Data API test: set POC_ALLOW_REMOTE_POOLER_TEST=true for an approved isolated PoC project.",
    );
  }
  if (!environment.SUPABASE_URL || !environment.SUPABASE_PUBLISHABLE_KEY) {
    throw new Error(
      "SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are required for the Data API test.",
    );
  }
  const supabaseUrl = new URL(environment.SUPABASE_URL);
  if (supabaseUrl.hostname !== `${projectRef}.supabase.co`) {
    throw new Error(
      "Refusing Data API test: SUPABASE_URL must match the declared isolated project ref.",
    );
  }
  if (supabaseUrl.pathname !== "/" || supabaseUrl.search || supabaseUrl.hash) {
    throw new Error(
      "Refusing Data API test: SUPABASE_URL must be the project root URL with no path, query, or fragment.",
    );
  }

  return { url: supabaseUrl.origin, publishableKey: environment.SUPABASE_PUBLISHABLE_KEY };
}

function requireSyntheticAccessTokens(
  environment: PocEnvironment,
  operation: string,
): { userAToken: string; userBToken: string; inactiveUserToken: string } {
  const tokens = requiredDataApiTokens.safeParse({
    userAToken: environment.POC_USER_A_ACCESS_TOKEN,
    userBToken: environment.POC_USER_B_ACCESS_TOKEN,
    inactiveUserToken: environment.POC_INACTIVE_USER_ACCESS_TOKEN,
  });
  if (!tokens.success) {
    throw new Error(
      `Synthetic A, B, and inactive-user access tokens are required for the ${operation}.`,
    );
  }
  return tokens.data;
}

function assertIsolatedAdminTarget(urlValue: string, environment: PocEnvironment): void {
  const url = new URL(urlValue);
  const databaseName = url.pathname.replace(/^\//, "");
  const isLocal = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  const isSupabasePooler = url.hostname.endsWith(".pooler.supabase.com");

  if (isLocal && databaseName === "scentora_o013_poc") return;

  const projectRef = requireIsolatedRemoteProjectRef(environment);
  if (url.hostname === `db.${projectRef}.supabase.co` && isSessionPort(url.port)) return;
  if (isSupabasePooler && isSessionPort(url.port) && url.username.endsWith(`.${projectRef}`))
    return;

  throw new Error(
    "Refusing administrator connection: target must be local scentora_o013_poc, or the declared isolated Supabase direct/session-pooler project.",
  );
}

function assertIsolatedRuntimeTarget(urlValue: string, environment: PocEnvironment): void {
  const url = new URL(urlValue);
  const isSupabasePooler = url.hostname.endsWith(".pooler.supabase.com");
  const projectRef = requireIsolatedRemoteProjectRef(environment);

  if (isSupabasePooler && url.port === "6543" && url.username === `${roles.app}.${projectRef}`)
    return;

  throw new Error(
    "Refusing runtime connection: target must use the scentora_o013_app shared Transaction-pooler username on port 6543 for the declared isolated project.",
  );
}

function requireIsolatedRemoteProjectRef(environment: PocEnvironment): string {
  const projectRef = environment.POC_REMOTE_POC_PROJECT_REF;
  if (!projectRef) {
    throw new Error("Refusing remote connection: an explicit isolated project ref is required.");
  }
  if (projectRef === "scentora-os-dev") {
    throw new Error("Refusing remote connection: scentora-os-dev is not an approved O-013 target.");
  }
  return projectRef;
}

function isSessionPort(port: string): boolean {
  return port === "" || port === "5432";
}
