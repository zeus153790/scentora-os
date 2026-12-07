import { describe, expect, it } from "vitest";
import { createRuntimePoolConfig } from "../src/pool.js";

describe("runtime pool TLS configuration", () => {
  it("preserves local PostgreSQL behavior without TLS options", () => {
    const config = createRuntimePoolConfig("postgresql://user:password@127.0.0.1:5432/scentora_o013_poc");

    expect(config.ssl).toBeUndefined();
  });

  it("uses the module-resolved Supabase CA with strict verification for remote connections", () => {
    const config = createRuntimePoolConfig(
      "postgresql://scentora_o013_app.isolatedpocref:password@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
    );
    const ssl = config.ssl as { ca?: string; rejectUnauthorized?: boolean };

    expect(ssl.rejectUnauthorized).toBe(true);
    expect(ssl.ca).toContain("BEGIN CERTIFICATE");
  });
});
