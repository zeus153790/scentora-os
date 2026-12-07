import { describe, expect, it } from "vitest";
import {
  assertMutationAllowed,
  readPocEnvironment,
  requireAdminDatabaseUrl,
  requireDataApiSmokeInputs,
  requireSyntheticAuthFixtureInputs,
  requireRuntimeDatabaseUrl,
  requireS15PreviewFixtureInputs,
  requireS15PreviewInputs,
} from "../src/config.js";

describe("O-013 target safety checks", () => {
  it("accepts only the named local isolated database for administrative mutation", () => {
    const environment = readPocEnvironment({
      POC_ADMIN_DATABASE_URL: "postgresql://user:password@127.0.0.1:5432/scentora_o013_poc",
      POC_ALLOW_DATABASE_MUTATION: "true",
    });

    expect(requireAdminDatabaseUrl(environment)).toContain("scentora_o013_poc");
    expect(() => assertMutationAllowed(environment)).not.toThrow();
  });

  it("allows absent, blank, or incomplete Data API tokens for isolated migration operations", () => {
    const absent = readPocEnvironment({
      POC_ADMIN_DATABASE_URL: "postgresql://user:password@127.0.0.1:5432/scentora_o013_poc",
      POC_ALLOW_DATABASE_MUTATION: "true",
    });
    const blank = readPocEnvironment({
      POC_ADMIN_DATABASE_URL: "postgresql://user:password@127.0.0.1:5432/scentora_o013_poc",
      POC_ALLOW_DATABASE_MUTATION: "true",
      POC_USER_A_ACCESS_TOKEN: "",
      POC_USER_B_ACCESS_TOKEN: "incomplete",
      POC_INACTIVE_USER_ACCESS_TOKEN: "",
    });

    expect(requireAdminDatabaseUrl(absent)).toContain("scentora_o013_poc");
    expect(requireAdminDatabaseUrl(blank)).toContain("scentora_o013_poc");
    expect(() => assertMutationAllowed(blank)).not.toThrow();
  });

  it("rejects the existing development project and arbitrary database names", () => {
    const environment = readPocEnvironment({
      POC_ADMIN_DATABASE_URL: "postgresql://user:password@127.0.0.1:5432/scentora_os_dev",
      POC_ALLOW_DATABASE_MUTATION: "true",
    });

    expect(() => requireAdminDatabaseUrl(environment)).toThrow(/isolated/i);
  });

  it("requires an explicit project reference for remote pooler use", () => {
    const environment = readPocEnvironment({
      POC_RUNTIME_DATABASE_URL:
        "postgresql://user:password@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
    });

    expect(() => requireRuntimeDatabaseUrl(environment)).toThrow(/isolated/i);
  });

  it("binds a remote pooler username to an explicitly named non-development PoC ref", () => {
    const allowed = readPocEnvironment({
      POC_RUNTIME_DATABASE_URL:
        "postgresql://scentora_o013_app.isolatedpocref:password@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
      POC_REMOTE_POC_PROJECT_REF: "isolatedpocref",
    });
    const development = readPocEnvironment({
      POC_RUNTIME_DATABASE_URL:
        "postgresql://scentora_o013_app.scentora-os-dev:password@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
      POC_REMOTE_POC_PROJECT_REF: "scentora-os-dev",
    });

    expect(requireRuntimeDatabaseUrl(allowed)).toContain("isolatedpocref");
    expect(() => requireRuntimeDatabaseUrl(development)).toThrow(/not an approved/i);
  });

  it("rejects the NOLOGIN runtime role and other usernames at the transaction pooler", () => {
    const shared = {
      POC_REMOTE_POC_PROJECT_REF: "isolatedpocref",
    };
    const runtimeRole = readPocEnvironment({
      ...shared,
      POC_RUNTIME_DATABASE_URL:
        "postgresql://scentora_o013_runtime.isolatedpocref:password@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
    });
    const postgresRole = readPocEnvironment({
      ...shared,
      POC_RUNTIME_DATABASE_URL:
        "postgresql://postgres.isolatedpocref:password@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
    });

    expect(() => requireRuntimeDatabaseUrl(runtimeRole)).toThrow(/scentora_o013_app/i);
    expect(() => requireRuntimeDatabaseUrl(postgresRole)).toThrow(/scentora_o013_app/i);
  });

  it("allows administrator access only to the declared direct or session-pooler PoC target", () => {
    const direct = readPocEnvironment({
      POC_ADMIN_DATABASE_URL:
        "postgresql://postgres:password@db.isolatedpocref.supabase.co:5432/postgres",
      POC_REMOTE_POC_PROJECT_REF: "isolatedpocref",
    });
    const wrongTarget = readPocEnvironment({
      POC_ADMIN_DATABASE_URL:
        "postgresql://postgres:password@db.anotherproject.supabase.co:5432/postgres",
      POC_REMOTE_POC_PROJECT_REF: "isolatedpocref",
    });

    expect(requireAdminDatabaseUrl(direct)).toContain("db.isolatedpocref.supabase.co");
    expect(() => requireAdminDatabaseUrl(wrongTarget)).toThrow(/administrator connection/i);
  });

  it("binds the Data API URL to the declared isolated project ref", () => {
    const shared = {
      POC_REMOTE_POC_PROJECT_REF: "isolatedpocref",
      POC_ALLOW_REMOTE_POOLER_TEST: "true" as const,
      SUPABASE_PUBLISHABLE_KEY: "publishable-key-placeholder",
      POC_USER_A_ACCESS_TOKEN: "a".repeat(20),
      POC_USER_B_ACCESS_TOKEN: "b".repeat(20),
      POC_INACTIVE_USER_ACCESS_TOKEN: "c".repeat(20),
    };
    const allowed = readPocEnvironment({
      ...shared,
      SUPABASE_URL: "https://isolatedpocref.supabase.co",
    });
    const wrongProject = readPocEnvironment({
      ...shared,
      SUPABASE_URL: "https://anotherproject.supabase.co",
    });

    expect(requireDataApiSmokeInputs(allowed).url).toContain("isolatedpocref.supabase.co");
    expect(() => requireDataApiSmokeInputs(wrongProject)).toThrow(/must match/i);
  });

  it("requires the Data API URL to be the isolated project root URL", () => {
    const environment = readPocEnvironment({
      POC_REMOTE_POC_PROJECT_REF: "isolatedpocref",
      POC_ALLOW_REMOTE_POOLER_TEST: "true",
      SUPABASE_URL: "https://isolatedpocref.supabase.co/rest/v1",
      SUPABASE_PUBLISHABLE_KEY: "publishable-key-placeholder",
      POC_USER_A_ACCESS_TOKEN: "a".repeat(20),
      POC_USER_B_ACCESS_TOKEN: "b".repeat(20),
      POC_INACTIVE_USER_ACCESS_TOKEN: "c".repeat(20),
    });

    expect(() => requireDataApiSmokeInputs(environment)).toThrow(/project root URL/i);
  });

  it("requires all three Data API tokens to be at least 20 characters", () => {
    const shared = {
      POC_REMOTE_POC_PROJECT_REF: "isolatedpocref",
      POC_ALLOW_REMOTE_POOLER_TEST: "true" as const,
      SUPABASE_URL: "https://isolatedpocref.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "publishable-key-placeholder",
      POC_USER_A_ACCESS_TOKEN: "a".repeat(20),
      POC_USER_B_ACCESS_TOKEN: "",
      POC_INACTIVE_USER_ACCESS_TOKEN: "short",
    };

    expect(() => requireDataApiSmokeInputs(readPocEnvironment(shared))).toThrow(
      /tokens are required/i,
    );
  });

  it("requires a separate opt-in before synthetic Auth-user provisioning", () => {
    const shared = {
      POC_ADMIN_DATABASE_URL:
        "postgresql://postgres:password@db.isolatedpocref.supabase.co:5432/postgres",
      POC_ALLOW_DATABASE_MUTATION: "true" as const,
      POC_REMOTE_POC_PROJECT_REF: "isolatedpocref",
      POC_ALLOW_REMOTE_POOLER_TEST: "true" as const,
      SUPABASE_URL: "https://isolatedpocref.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "publishable-key-placeholder",
    };

    expect(() => requireSyntheticAuthFixtureInputs(readPocEnvironment(shared))).toThrow(
      /synthetic Auth-user creation/i,
    );
    expect(() =>
      requireSyntheticAuthFixtureInputs(
        readPocEnvironment({ ...shared, POC_ALLOW_SYNTHETIC_AUTH_FIXTURES: "true" }),
      ),
    ).not.toThrow();
  });

  it("accepts only an explicitly opted-in isolated Vercel preview URL for S-15", () => {
    const shared = {
      POC_REMOTE_POC_PROJECT_REF: "isolatedpocref",
      POC_ALLOW_REMOTE_POOLER_TEST: "true" as const,
      POC_ALLOW_S15_PREVIEW_TEST: "true" as const,
      POC_S15_PREVIEW_TEST_SECRET: "s".repeat(20),
      POC_USER_A_ACCESS_TOKEN: "a".repeat(20),
      POC_USER_B_ACCESS_TOKEN: "b".repeat(20),
      POC_INACTIVE_USER_ACCESS_TOKEN: "c".repeat(20),
    };
    const preview = readPocEnvironment({
      ...shared,
      POC_S15_PREVIEW_URL: "https://o013-test.vercel.app",
    });
    const replacementPreview = readPocEnvironment({
      ...shared,
      POC_S15_PREVIEW_URL: "https://o013-test.vercel.app",
      POC_S15_REPLACEMENT_PREVIEW_URL: "https://o013-test-replacement.vercel.app",
    });
    const productionDomain = readPocEnvironment({
      ...shared,
      POC_S15_PREVIEW_URL: "https://scentora.nexamint.tech",
    });

    expect(requireS15PreviewInputs(preview).previewUrl).toBe("https://o013-test.vercel.app");
    expect(requireS15PreviewInputs(preview).useVercelCliBypass).toBe(false);
    expect(requireS15PreviewInputs(replacementPreview).replacementPreviewUrl).toBe(
      "https://o013-test-replacement.vercel.app",
    );
    expect(() => requireS15PreviewInputs(productionDomain)).toThrow(/\*\.vercel\.app preview URL/i);
    expect(() =>
      requireS15PreviewInputs(
        readPocEnvironment({
          ...shared,
          POC_S15_PREVIEW_URL: "https://o013-test.vercel.app",
          POC_S15_REPLACEMENT_PREVIEW_URL: "https://scentora.nexamint.tech",
        }),
      ),
    ).toThrow(/POC_S15_REPLACEMENT_PREVIEW_URL/i);
  });

  it("allows a separately explicit Vercel CLI bypass opt-in for protected Preview verification", () => {
    const inputs = requireS15PreviewInputs(
      readPocEnvironment({
        POC_REMOTE_POC_PROJECT_REF: "isolatedpocref",
        POC_ALLOW_REMOTE_POOLER_TEST: "true",
        POC_ALLOW_S15_PREVIEW_TEST: "true",
        POC_S15_USE_VERCEL_CLI_BYPASS: "true",
        POC_S15_PREVIEW_URL: "https://o013-test.vercel.app",
        POC_S15_PREVIEW_TEST_SECRET: "s".repeat(20),
        POC_USER_A_ACCESS_TOKEN: "a".repeat(20),
        POC_USER_B_ACCESS_TOKEN: "b".repeat(20),
        POC_INACTIVE_USER_ACCESS_TOKEN: "c".repeat(20),
      }),
    );

    expect(inputs.useVercelCliBypass).toBe(true);
  });

  it("refuses S-15 without an explicit opt-in or a server-side test secret", () => {
    const shared = {
      POC_REMOTE_POC_PROJECT_REF: "isolatedpocref",
      POC_ALLOW_REMOTE_POOLER_TEST: "true" as const,
      POC_S15_PREVIEW_URL: "https://o013-test.vercel.app",
      POC_USER_A_ACCESS_TOKEN: "a".repeat(20),
      POC_USER_B_ACCESS_TOKEN: "b".repeat(20),
      POC_INACTIVE_USER_ACCESS_TOKEN: "c".repeat(20),
    };

    expect(() => requireS15PreviewInputs(readPocEnvironment(shared))).toThrow(
      /POC_ALLOW_S15_PREVIEW_TEST/i,
    );
    expect(() =>
      requireS15PreviewInputs(
        readPocEnvironment({
          ...shared,
          POC_ALLOW_S15_PREVIEW_TEST: "true",
          POC_S15_PREVIEW_TEST_SECRET: "short",
        }),
      ),
    ).toThrow(/minimum-20-character/i);
  });

  it("requires both fixture and preview opt-ins before fixture-backed S-15", () => {
    const shared = {
      POC_ADMIN_DATABASE_URL:
        "postgresql://postgres:password@db.isolatedpocref.supabase.co:5432/postgres",
      POC_ALLOW_DATABASE_MUTATION: "true" as const,
      POC_REMOTE_POC_PROJECT_REF: "isolatedpocref",
      POC_ALLOW_REMOTE_POOLER_TEST: "true" as const,
      POC_ALLOW_SYNTHETIC_AUTH_FIXTURES: "true" as const,
      POC_ALLOW_S15_PREVIEW_TEST: "true" as const,
      POC_S15_PREVIEW_URL: "https://o013-test.vercel.app",
      POC_S15_PREVIEW_TEST_SECRET: "s".repeat(20),
      SUPABASE_URL: "https://isolatedpocref.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "publishable-key-placeholder",
    };

    expect(() => requireS15PreviewFixtureInputs(readPocEnvironment(shared))).toThrow(
      /POC_RUN_S15_WITH_AUTH_FIXTURES/i,
    );
    expect(() =>
      requireS15PreviewFixtureInputs(
        readPocEnvironment({ ...shared, POC_RUN_S15_WITH_AUTH_FIXTURES: "true" }),
      ),
    ).not.toThrow();
  });
});
