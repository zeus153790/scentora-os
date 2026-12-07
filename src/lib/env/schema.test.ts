import { describe, expect, it } from "vitest";

import {
  EnvironmentValidationError,
  parseApplicationEnvironment,
  parseDatabaseEnvironment,
  parseSupabaseEnvironment,
} from "@/lib/env/schema";

const validEnvironment = {
  DATABASE_URL: "postgresql://restricted-user@localhost:5432/scentora",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publishable-key",
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
};

describe("environment validation", () => {
  it("accepts a complete application environment", () => {
    expect(parseApplicationEnvironment(validEnvironment)).toEqual(validEnvironment);
  });

  it("does not require a database URL for server-side Auth configuration", () => {
    expect(parseSupabaseEnvironment(validEnvironment)).toEqual({
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: validEnvironment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      NEXT_PUBLIC_SUPABASE_URL: validEnvironment.NEXT_PUBLIC_SUPABASE_URL,
    });
  });

  it("rejects invalid database protocols and missing public configuration", () => {
    expect(() => parseDatabaseEnvironment({ DATABASE_URL: "https://example.com" })).toThrow(
      EnvironmentValidationError,
    );
    expect(() => parseSupabaseEnvironment({})).toThrow(EnvironmentValidationError);
  });
});
