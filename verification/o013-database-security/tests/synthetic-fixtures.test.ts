import { describe, expect, it, vi } from "vitest";

import {
  SyntheticFixtureLifecycleError,
  bindSyntheticMemberships,
  cleanupSyntheticFixtures,
  isRetryableIsolatedAdminConnectionError,
  recordSyntheticFixtureIdentity,
  runWithSyntheticFixtureCleanup,
  verifySyntheticFixtureCleanup,
  type IsolatedAdminPool,
  type SyntheticUser,
} from "../src/synthetic-fixtures.js";

const userA = syntheticUser("10000000-0000-4000-8000-0000000000a1");
const userB = syntheticUser("10000000-0000-4000-8000-0000000000b1");
const inactiveUser = syntheticUser("10000000-0000-4000-8000-0000000000c1");

describe("synthetic Auth fixture lifecycle", () => {
  it("retries idempotent membership binding after a terminated administrator connection", async () => {
    const first = createFakePool(async () => {
      throw { code: "08006", message: "connection terminated unexpectedly" };
    });
    const second = createFakePool(async () => ({ rows: [] }));
    const poolFactory = vi.fn().mockReturnValueOnce(first.pool).mockReturnValueOnce(second.pool);
    const delay = vi.fn(async () => undefined);

    await bindSyntheticMemberships(
      { inactiveUser, userA, userB },
      { createPool: poolFactory, delay, maxAttempts: 3 },
    );

    expect(poolFactory).toHaveBeenCalledTimes(2);
    expect(delay).toHaveBeenCalledWith(100);
    expect(first.end).toHaveBeenCalledTimes(1);
    expect(second.queries.some((query: string) => query.includes("INSERT INTO o013_poc.organization_members"))).toBe(
      true,
    );
  });

  it("retries cleanup after a terminated connection and permits idempotent repeated cleanup", async () => {
    const terminated = createFakePool(async () => {
      throw { code: "08006", message: "connection timeout" };
    });
    const successfulCleanup = createFakePool(async () => ({ rows: [] }));
    const repeatedCleanup = createFakePool(async () => ({ rows: [] }));
    const poolFactory = vi
      .fn()
      .mockReturnValueOnce(terminated.pool)
      .mockReturnValueOnce(successfulCleanup.pool)
      .mockReturnValueOnce(repeatedCleanup.pool);
    const delay = vi.fn(async () => undefined);

    await cleanupSyntheticFixtures([userA, userB, inactiveUser], {
      createPool: poolFactory,
      delay,
      maxAttempts: 3,
    });
    await cleanupSyntheticFixtures([userA, userB, inactiveUser], {
      createPool: poolFactory,
      delay,
      maxAttempts: 3,
    });

    expect(poolFactory).toHaveBeenCalledTimes(3);
    expect(delay).toHaveBeenCalledWith(100);
    expect(successfulCleanup.queries).toEqual(
      expect.arrayContaining([
        "BEGIN",
        "DELETE FROM o013_poc.organization_members WHERE user_id = ANY($1::uuid[])",
        "DELETE FROM auth.users WHERE id = ANY($1::uuid[])",
        "COMMIT",
      ]),
    );
    expect(repeatedCleanup.queries).toContain("COMMIT");
  });

  it("independently verifies that cleanup removed users and memberships", async () => {
    const clean = createFakePool(async () => ({ rows: [{ membership_count: 0, user_count: 0 }] }));
    await expect(
      verifySyntheticFixtureCleanup([userA], { createPool: () => clean.pool }),
    ).resolves.toBeUndefined();

    const incomplete = createFakePool(async () => ({ rows: [{ membership_count: 1, user_count: 0 }] }));
    await expect(
      verifySyntheticFixtureCleanup([userA], { createPool: () => incomplete.pool }),
    ).rejects.toThrow("Synthetic fixture cleanup verification failed.");
  });

  it("cleans only users created before an interrupted setup", async () => {
    const created = [userA, userB].map((user) => ({ userId: user.userId }));
    const primaryError = new Error("membership binding failed");
    const cleanup = vi.fn(async () => undefined);

    await expect(
      runWithSyntheticFixtureCleanup(created, async () => {
        throw primaryError;
      }, cleanup),
    ).rejects.toBe(primaryError);

    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(created.map((user) => user.userId)).toEqual([userA.userId, userB.userId]);
  });

  it("records an Auth-created identity before session verification and rejects duplicates", () => {
    const created: { userId: string }[] = [];

    expect(recordSyntheticFixtureIdentity(created, userA.userId)).toEqual({ userId: userA.userId });
    expect(() => recordSyntheticFixtureIdentity(created, userA.userId)).toThrow(
      "Synthetic fixture identity was returned more than once.",
    );
    expect(created).toEqual([{ userId: userA.userId }]);
  });

  it("preserves original and cleanup failures separately", async () => {
    const primaryError = new Error("primary operation failed");
    const cleanupError = new Error("cleanup connection failed");

    const result = await runWithSyntheticFixtureCleanup(
      [userA],
      async () => {
        throw primaryError;
      },
      async () => {
        throw cleanupError;
      },
    ).catch((error: unknown) => error);

    expect(result).toBeInstanceOf(SyntheticFixtureLifecycleError);
    expect((result as SyntheticFixtureLifecycleError).primaryError).toBe(primaryError);
    expect((result as SyntheticFixtureLifecycleError).cleanupError).toBe(cleanupError);
    expect((result as Error).message).toBe("Synthetic fixture execution and cleanup both failed.");
  });

  it("retries only transient connection failures", () => {
    expect(isRetryableIsolatedAdminConnectionError({ code: "08006" })).toBe(true);
    expect(
      isRetryableIsolatedAdminConnectionError({ message: "Connection terminated due to connection timeout" }),
    ).toBe(true);
    expect(isRetryableIsolatedAdminConnectionError({ code: "42501" })).toBe(false);
    expect(isRetryableIsolatedAdminConnectionError(new Error("permission denied"))).toBe(false);
  });
});

function syntheticUser(userId: string): SyntheticUser {
  return { accessToken: "token-not-used-by-these-tests", userId };
}

function createFakePool(
  queryHandler: (text: string, values?: readonly unknown[]) => Promise<{ rows: readonly Record<string, unknown>[] }>,
): {
  readonly end: ReturnType<typeof vi.fn>;
  readonly pool: IsolatedAdminPool;
  readonly queries: string[];
} {
  const queries: string[] = [];
  const end = vi.fn(async () => undefined);
  const pool: IsolatedAdminPool = {
    async query<Row extends Record<string, unknown> = Record<string, unknown>>(
      text: string,
      values?: readonly unknown[],
    ) {
      queries.push(text.replace(/\s+/g, " ").trim());
      return (await queryHandler(text, values)) as { rows: readonly Row[] };
    },
    end,
  };
  return { end, pool, queries };
}
