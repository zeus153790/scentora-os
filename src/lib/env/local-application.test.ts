import { describe, expect, it } from "vitest";

import { EnvironmentValidationError } from "@/lib/env/schema";
import {
  parseApplicationBootstrapEnvironment,
  parseApplicationRuntimeEnvironment,
  parseLocalBootstrapEnvironment,
  parseLocalRuntimeEnvironment,
} from "@/lib/env/local-application";

const validEnvironment = {
  DATABASE_URL: "postgresql://scentora_app_login:local-password@127.0.0.1:55432/scentora_app_local",
  SCENTORA_LOCAL_APP_MODE: "true",
};

describe("local application environment", () => {
  it("accepts only the restricted login against the isolated local database", () => {
    expect(parseLocalRuntimeEnvironment(validEnvironment)).toEqual(validEnvironment);
  });

  it.each([
    [
      "remote database",
      {
        ...validEnvironment,
        DATABASE_URL: "postgresql://scentora_app_login:x@db.example.com/scentora_app_local",
      },
    ],
    [
      "PoC role",
      {
        ...validEnvironment,
        DATABASE_URL: "postgresql://scentora_o013_app:x@127.0.0.1/scentora_app_local",
      },
    ],
    [
      "wrong database",
      { ...validEnvironment, DATABASE_URL: "postgresql://scentora_app_login:x@127.0.0.1/postgres" },
    ],
    ["disabled local mode", { ...validEnvironment, SCENTORA_LOCAL_APP_MODE: "false" }],
  ])("rejects %s", (_label, environment) => {
    expect(() => parseLocalRuntimeEnvironment(environment)).toThrow(EnvironmentValidationError);
  });

  it("requires a separate server-only initial Owner bootstrap token", () => {
    expect(() => parseLocalBootstrapEnvironment(validEnvironment)).toThrow(
      EnvironmentValidationError,
    );
    expect(
      parseLocalBootstrapEnvironment({
        ...validEnvironment,
        SCENTORA_OWNER_BOOTSTRAP_TOKEN: "a".repeat(32),
      }),
    ).toMatchObject({ SCENTORA_LOCAL_APP_MODE: "true" });
  });

  it("accepts only the approved development transaction pooler with strict CA input", () => {
    const developmentEnvironment = {
      DATABASE_CA_CERTIFICATE: Buffer.from(
        "-----BEGIN CERTIFICATE-----\ndevelopment-test\n-----END CERTIFICATE-----",
      ).toString("base64"),
      DATABASE_URL:
        "postgresql://scentora_app_login.gmgvcugigtvvbtjserzq:password@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres",
      NEXT_PUBLIC_SUPABASE_URL: "https://gmgvcugigtvvbtjserzq.supabase.co",
      SCENTORA_DEVELOPMENT_APP_MODE: "true",
    };

    expect(parseApplicationRuntimeEnvironment(developmentEnvironment)).toMatchObject({
      kind: "development",
    });
    expect(
      parseApplicationBootstrapEnvironment({
        ...developmentEnvironment,
        SCENTORA_OWNER_BOOTSTRAP_TOKEN: "a".repeat(32),
      }),
    ).toMatchObject({ kind: "development" });
  });

  it.each([
    [
      "the direct host",
      "postgresql://scentora_app_login.gmgvcugigtvvbtjserzq:password@db.gmgvcugigtvvbtjserzq.supabase.co:5432/postgres",
    ],
    [
      "the wrong project",
      "postgresql://scentora_app_login.ealodyrihetjeolwfwgz:password@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres",
    ],
    [
      "the session pooler",
      "postgresql://scentora_app_login.gmgvcugigtvvbtjserzq:password@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres",
    ],
  ])("rejects development runtime using %s", (_label, databaseUrl) => {
    expect(() =>
      parseApplicationRuntimeEnvironment({
        DATABASE_CA_CERTIFICATE: Buffer.from(
          "-----BEGIN CERTIFICATE-----\ntest\n-----END CERTIFICATE-----",
        ).toString("base64"),
        DATABASE_URL: databaseUrl,
        NEXT_PUBLIC_SUPABASE_URL: "https://gmgvcugigtvvbtjserzq.supabase.co",
        SCENTORA_DEVELOPMENT_APP_MODE: "true",
      }),
    ).toThrow(EnvironmentValidationError);
  });
});
