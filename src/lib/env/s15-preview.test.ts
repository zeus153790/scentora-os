import { describe, expect, it } from "vitest";

import {
  isS15PreviewProbeEnabled,
  o013PocProjectRef,
  parseS15PreviewEnvironment,
} from "@/lib/env/s15-preview";

const certificate = "-----BEGIN CERTIFICATE-----\\nplaceholder\\n-----END CERTIFICATE-----";

function previewEnvironment(overrides: Record<string, string | undefined> = {}) {
  return {
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publishable-key",
    NEXT_PUBLIC_SUPABASE_URL: `https://${o013PocProjectRef}.supabase.co`,
    O013_S15_ENABLED: "true",
    O013_S15_PROBE_SECRET: "s".repeat(20),
    O013_S15_RUNTIME_DATABASE_CA_CERTIFICATE: certificate,
    O013_S15_RUNTIME_DATABASE_URL: `postgresql://scentora_o013_app.${o013PocProjectRef}:password@aws-0-us-east-1.pooler.supabase.com:6543/postgres`,
    O013_S15_RUNTIME_PROJECT_REF: o013PocProjectRef,
    VERCEL_DEPLOYMENT_ID: "dpl_preview_fixture",
    VERCEL_ENV: "preview",
    ...overrides,
  };
}

describe("S-15 Preview environment", () => {
  it("accepts only the explicit isolated Preview configuration", () => {
    const parsed = parseS15PreviewEnvironment(previewEnvironment());

    expect(parsed.projectRef).toBe(o013PocProjectRef);
    expect(parsed.runtimeDatabaseCaCertificate).toContain("BEGIN CERTIFICATE");
    expect(isS15PreviewProbeEnabled(previewEnvironment())).toBe(true);
  });

  it("is disabled outside Preview even if the feature flag is set", () => {
    expect(isS15PreviewProbeEnabled(previewEnvironment({ VERCEL_ENV: "production" }))).toBe(false);
    expect(isS15PreviewProbeEnabled(previewEnvironment({ O013_S15_ENABLED: "false" }))).toBe(false);
  });

  it("rejects development, direct, session-pooler, and non-app runtime targets", () => {
    expect(() =>
      parseS15PreviewEnvironment(
        previewEnvironment({
          O013_S15_RUNTIME_PROJECT_REF: "scentora-os-dev",
        }),
      ),
    ).toThrow(/S-15 preview/i);
    expect(() =>
      parseS15PreviewEnvironment(
        previewEnvironment({
          O013_S15_RUNTIME_DATABASE_URL: `postgresql://postgres:password@db.${o013PocProjectRef}.supabase.co:5432/postgres`,
        }),
      ),
    ).toThrow(/restricted isolated Transaction-pooler/i);
    expect(() =>
      parseS15PreviewEnvironment(
        previewEnvironment({
          O013_S15_RUNTIME_DATABASE_URL: `postgresql://scentora_o013_runtime.${o013PocProjectRef}:password@aws-0-us-east-1.pooler.supabase.com:6543/postgres`,
        }),
      ),
    ).toThrow(/restricted isolated Transaction-pooler/i);
  });

  it("rejects a non-isolated Auth project, invalid certificate, or non-Preview deployment", () => {
    expect(() =>
      parseS15PreviewEnvironment(
        previewEnvironment({ NEXT_PUBLIC_SUPABASE_URL: "https://scentora-os-dev.supabase.co" }),
      ),
    ).toThrow(/approved isolated Supabase Auth project/i);
    expect(() =>
      parseS15PreviewEnvironment(
        previewEnvironment({ O013_S15_RUNTIME_DATABASE_CA_CERTIFICATE: "not a certificate" }),
      ),
    ).toThrow(/CA certificate/i);
    expect(() =>
      parseS15PreviewEnvironment(previewEnvironment({ VERCEL_ENV: "production" })),
    ).toThrow(/S-15 preview/i);
  });
});
