import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { logS15PreviewFailure, POST } from "@/app/api/o013/s15/probe/route";

describe("S-15 probe route", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is unavailable outside an explicitly enabled Vercel Preview", async () => {
    vi.stubEnv("O013_S15_ENABLED", "false");
    vi.stubEnv("VERCEL_ENV", "production");

    const response = await POST(
      new NextRequest("https://example.test/api/o013/s15/probe", {
        body: JSON.stringify({ scenario: "read" }),
        method: "POST",
      }),
    );

    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Vary")).toContain("Authorization");
  });

  it("does not expose an Auth rejection marker until the probe secret is verified", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://ealodyrihetjeolwfwgz.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable-key");
    vi.stubEnv("O013_S15_ENABLED", "true");
    vi.stubEnv("O013_S15_PROBE_SECRET", "s".repeat(20));
    vi.stubEnv(
      "O013_S15_RUNTIME_DATABASE_CA_CERTIFICATE",
      "-----BEGIN CERTIFICATE-----\nvalue\n-----END CERTIFICATE-----",
    );
    vi.stubEnv(
      "O013_S15_RUNTIME_DATABASE_URL",
      "postgresql://scentora_o013_app.ealodyrihetjeolwfwgz:password@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
    );
    vi.stubEnv("O013_S15_RUNTIME_PROJECT_REF", "ealodyrihetjeolwfwgz");
    vi.stubEnv("VERCEL_DEPLOYMENT_ID", "dpl_test");
    vi.stubEnv("VERCEL_ENV", "preview");

    const response = await POST(
      new NextRequest("https://example.test/api/o013/s15/probe", {
        body: JSON.stringify({ scenario: "health" }),
        headers: { "x-o013-s15-secret": "s".repeat(20) },
        method: "POST",
      }),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("x-o013-s15-probe-secret")).toBe("verified");
  });

  it("logs only an allow-listed diagnostic code for an arbitrary runtime error", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    logS15PreviewFailure(
      Object.assign(new Error("sensitive driver details must not reach Preview logs"), {
        name: "PotentiallySensitiveDriverError",
      }),
    );

    expect(log).toHaveBeenCalledWith({
      event: "o013_s15_probe_failed",
      safetyCode: "unclassified_runtime_failure",
    });
    log.mockRestore();
  });
});
