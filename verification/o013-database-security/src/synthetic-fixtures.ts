import { fixtures } from "./constants.js";

export interface SyntheticFixtureIdentity {
  readonly userId: string;
}

export interface SyntheticUser extends SyntheticFixtureIdentity {
  readonly accessToken: string;
}

interface AdminQueryResult<Row extends Record<string, unknown> = Record<string, unknown>> {
  readonly rows: readonly Row[];
}

export interface IsolatedAdminPool {
  query<Row extends Record<string, unknown> = Record<string, unknown>>(
    text: string,
    values?: readonly unknown[],
  ): Promise<AdminQueryResult<Row>>;
  end(): Promise<void>;
}

export interface SyntheticFixtureDependencies {
  readonly createPool: () => IsolatedAdminPool;
  readonly delay?: (milliseconds: number) => Promise<void>;
  readonly maxAttempts?: number;
}

const defaultMaxAttempts = 3;

/**
 * Keeps both errors available when an operation fails and its compensating
 * cleanup also fails. The public message is deliberately fixed; it cannot
 * disclose a database URL, SQL statement, access token, or generated email.
 */
export class SyntheticFixtureLifecycleError extends Error {
  public declare readonly primaryError: unknown;
  public declare readonly cleanupError: unknown;

  public constructor(primaryError: unknown, cleanupError: unknown) {
    super("Synthetic fixture execution and cleanup both failed.");
    this.name = "SyntheticFixtureLifecycleError";
    Object.defineProperties(this, {
      cleanupError: { enumerable: false, value: cleanupError },
      primaryError: { enumerable: false, value: primaryError },
    });
  }
}

/**
 * Records a generated Auth user immediately after Auth has returned its id.
 * This is deliberately before session/JWT verification: if verification then
 * fails, compensating cleanup still knows the exact generated id to remove.
 */
export function recordSyntheticFixtureIdentity(
  users: SyntheticFixtureIdentity[],
  userId: string,
): SyntheticFixtureIdentity {
  if (users.some((user) => user.userId === userId)) {
    throw new Error("Synthetic fixture identity was returned more than once.");
  }
  const user = Object.freeze({ userId });
  users.push(user);
  return user;
}

/**
 * Binds the three ephemeral users in one idempotent statement. Retrying is
 * limited to connection-class failures and creates a fresh strict-TLS pool on
 * every attempt; authorization, SQL, and target-validation failures are never
 * retried or converted to success.
 */
export async function bindSyntheticMemberships(
  users: {
    readonly userA: SyntheticUser;
    readonly userB: SyntheticUser;
    readonly inactiveUser: SyntheticUser;
  },
  dependencies: SyntheticFixtureDependencies,
): Promise<void> {
  await runWithIsolatedAdminRetry(dependencies, async (pool) => {
    await pool.query(
      `
        INSERT INTO o013_poc.organization_members (organization_id, user_id, is_active)
        VALUES ($1, $2, true), ($3, $4, true), ($5, $6, false)
        ON CONFLICT (organization_id, user_id) DO UPDATE SET is_active = EXCLUDED.is_active
      `,
      [
        fixtures.organizationA,
        users.userA.userId,
        fixtures.organizationB,
        users.userB.userId,
        fixtures.organizationA,
        users.inactiveUser.userId,
      ],
    );
  });
}

/**
 * Deletes only the generated users known to this process. The transaction and
 * deletes are idempotent, so a retry after a terminated connection is safe.
 */
export async function cleanupSyntheticFixtures(
  users: readonly SyntheticFixtureIdentity[],
  dependencies: SyntheticFixtureDependencies,
): Promise<void> {
  if (users.length === 0) return;

  const userIds = users.map((user) => user.userId);
  await runWithIsolatedAdminRetry(dependencies, async (pool) => {
    let transactionOpen = false;
    try {
      await pool.query("BEGIN");
      transactionOpen = true;
      await pool.query(
        "DELETE FROM o013_poc.organization_members WHERE user_id = ANY($1::uuid[])",
        [userIds],
      );
      await pool.query("DELETE FROM auth.users WHERE id = ANY($1::uuid[])", [userIds]);
      await pool.query("COMMIT");
      transactionOpen = false;
    } catch (error) {
      if (transactionOpen) {
        await pool.query("ROLLBACK").catch(() => undefined);
      }
      throw error;
    }
  });
}

/**
 * Uses a separate fresh connection after cleanup. This confirms that neither
 * Auth rows nor PoC memberships remain, rather than assuming a DELETE worked.
 */
export async function verifySyntheticFixtureCleanup(
  users: readonly SyntheticFixtureIdentity[],
  dependencies: SyntheticFixtureDependencies,
): Promise<void> {
  if (users.length === 0) return;

  const userIds = users.map((user) => user.userId);
  await runWithIsolatedAdminRetry(dependencies, async (pool) => {
    const result = await pool.query<{ user_count: number; membership_count: number }>(
      `
        SELECT
          (SELECT count(*)::integer FROM auth.users WHERE id = ANY($1::uuid[])) AS user_count,
          (
            SELECT count(*)::integer
            FROM o013_poc.organization_members
            WHERE user_id = ANY($1::uuid[])
          ) AS membership_count
      `,
      [userIds],
    );
    const verification = result.rows[0];
    if (!verification || verification.user_count !== 0 || verification.membership_count !== 0) {
      throw new Error("Synthetic fixture cleanup verification failed.");
    }
  });
}

/**
 * Always runs compensating cleanup for the users created so far. If cleanup
 * fails as well, callers receive a fixed lifecycle error that retains each
 * cause separately for safe local diagnosis.
 */
export async function runWithSyntheticFixtureCleanup<T>(
  users: readonly SyntheticFixtureIdentity[],
  operation: () => Promise<T>,
  cleanup: () => Promise<void>,
): Promise<T> {
  let primaryError: unknown;
  try {
    return await operation();
  } catch (error) {
    primaryError = error;
    throw error;
  } finally {
    try {
      await cleanup();
    } catch (cleanupError) {
      if (primaryError !== undefined) {
        throw new SyntheticFixtureLifecycleError(primaryError, cleanupError);
      }
      throw cleanupError;
    }
  }
}

export function isRetryableIsolatedAdminConnectionError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;

  const code = "code" in error && typeof error.code === "string" ? error.code : undefined;
  if (code?.startsWith("08") || code === "57P01") return true;

  const message = "message" in error && typeof error.message === "string" ? error.message : "";
  return /connection (?:terminated|reset|timeout|timed out)|connection timeout/i.test(message);
}

async function runWithIsolatedAdminRetry<T>(
  dependencies: SyntheticFixtureDependencies,
  operation: (pool: IsolatedAdminPool) => Promise<T>,
): Promise<T> {
  const maxAttempts = dependencies.maxAttempts ?? defaultMaxAttempts;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new Error("Synthetic fixture retry configuration must allow at least one attempt.");
  }

  const delay = dependencies.delay ?? defaultDelay;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const pool = dependencies.createPool();
    let result: T | undefined;
    let operationError: unknown;

    try {
      result = await operation(pool);
    } catch (error) {
      operationError = error;
    }

    let closeError: unknown;
    try {
      await pool.end();
    } catch (error) {
      closeError = error;
    }

    const error = operationError ?? closeError;
    if (error === undefined) return result as T;

    lastError = error;
    if (!isRetryableIsolatedAdminConnectionError(error) || attempt === maxAttempts) {
      throw error;
    }

    await delay(attempt * 100);
  }

  throw lastError;
}

function defaultDelay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
