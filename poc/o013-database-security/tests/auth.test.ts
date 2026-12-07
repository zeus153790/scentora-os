import { describe, expect, it } from "vitest";
import { resolveServerTenantRequest, type AuthVerifier } from "../src/auth.js";
import { fixtures } from "../src/constants.js";

const verifiedToken = "v".repeat(20);

describe("server identity boundary", () => {
  it("uses the independently verified subject rather than a client-supplied actor ID", async () => {
    const verifier: AuthVerifier = {
      verifyAccessToken: async () => ({ userId: fixtures.userA }),
    };

    const context = await resolveServerTenantRequest(verifier, {
      accessToken: verifiedToken,
      organizationId: fixtures.organizationA,
      userId: fixtures.userB,
    });

    expect(context).toEqual({ identity: { userId: fixtures.userA }, organizationId: fixtures.organizationA });
  });

  it("rejects an invalid or forged access token before a database transaction is opened", async () => {
    const verifier: AuthVerifier = {
      verifyAccessToken: async () => {
        throw new Error("Supabase Auth did not verify the access token.");
      },
    };

    await expect(
      resolveServerTenantRequest(verifier, {
        accessToken: verifiedToken,
        organizationId: fixtures.organizationA,
      }),
    ).rejects.toThrow(/did not verify/i);
  });

  it("rejects a malformed tenant identifier before it reaches authorization logic", async () => {
    const verifier: AuthVerifier = { verifyAccessToken: async () => ({ userId: fixtures.userA }) };

    await expect(
      resolveServerTenantRequest(verifier, { accessToken: verifiedToken, organizationId: "not-a-uuid" }),
    ).rejects.toThrow();
  });
});
