import "server-only";

import { Pool } from "pg";
import { z } from "zod";

import { parseS15PreviewEnvironment, type S15PreviewEnvironment } from "@/lib/env/s15-preview";

const runtimeRole = "scentora_o013_runtime";
const organizationA = "00000000-0000-4000-8000-0000000000a1";
const organizationB = "00000000-0000-4000-8000-0000000000b1";
const tenantRecordA = "20000000-0000-4000-8000-0000000000a1";
const tenantRecordB = "20000000-0000-4000-8000-0000000000b1";
const runtimeConnectionMaxAttempts = 2;
const runtimeConnectionRetryDelayMilliseconds = 100;
const runtimePoolConnectionTimeoutMilliseconds = 10_000;
const runtimePoolIdleTimeoutMilliseconds = 10_000;
const runtimePoolMax = 2;

const actorIdSchema = z.string().uuid();
const nonCrossScenarioSchema = z.enum(["health", "read", "forced_failure"]);
const crossScenarioSchema = z.enum(["cross_tenant_read", "cross_tenant_write"]);

export const s15ProbeRequestSchema = z.union([
  z.object({ scenario: nonCrossScenarioSchema }).strict(),
  z.object({ scenario: crossScenarioSchema, targetRecordId: z.string().uuid() }).strict(),
]);

export type S15ProbeRequest = z.infer<typeof s15ProbeRequestSchema>;
export type S15ProbeOutcome = "ok" | "denied" | "rolled_back";

export interface S15PreviewProbeResult {
  readonly databaseProjectRef: string;
  readonly directRuntimeLoginDenied: true;
  readonly namedPreparedStatementCount: 0;
  readonly outcome: S15ProbeOutcome;
  readonly runtimePoolMax: 2;
  readonly transactionContextAfter: Readonly<{
    claims: null;
    organizationId: null;
  }>;
  readonly visibleOrganizationIds: readonly string[];
}

export type S15RuntimeSafetyCode =
  | "cross_tenant_row_visible"
  | "direct_login_check_unavailable"
  | "direct_login_granted"
  | "named_prepared_statement_detected"
  | "prepared_statement_check_unavailable"
  | "rollback_cleanup_failed"
  | "runtime_connection_acquisition_timeout"
  | "runtime_connection_rejected"
  | "runtime_connection_terminated"
  | "runtime_connection_unavailable"
  | "runtime_idle_connection_terminated"
  | "transaction_commit_failed"
  | "transaction_context_initialization_failed"
  | "transaction_context_not_cleared";

interface QueryResult<Row> {
  readonly rows: readonly Row[];
}

interface RuntimeClient {
  query<Row extends Record<string, unknown> = Record<string, unknown>>(
    text: string,
    values?: readonly unknown[],
  ): Promise<QueryResult<Row>>;
  release(error?: Error): void;
}

type RuntimeConnectionRetryDelay = (milliseconds: number) => Promise<void>;

export interface S15RuntimePool {
  connect(): Promise<RuntimeClient>;
  query<Row extends Record<string, unknown> = Record<string, unknown>>(
    text: string,
    values?: readonly unknown[],
  ): Promise<QueryResult<Row>>;
}

class ExpectedProbeDenial extends Error {
  public constructor() {
    super("S-15 probe access was denied");
    this.name = "ExpectedProbeDenial";
  }
}

class ExpectedProbeRollback extends Error {
  public constructor() {
    super("S-15 probe forced a rollback");
    this.name = "ExpectedProbeRollback";
  }
}

class S15RuntimeSafetyError extends Error {
  public constructor(
    public readonly safetyCode: S15RuntimeSafetyCode,
    message: string,
  ) {
    super(message);
    this.name = "S15RuntimeSafetyError";
  }
}

/**
 * Returns a fixed, non-sensitive invariant label suitable for Preview logs.
 * Database errors, query text, credentials, tokens, and rows stay private.
 */
export function getS15RuntimeSafetyCode(error: unknown): S15RuntimeSafetyCode | undefined {
  return error instanceof S15RuntimeSafetyError ? error.safetyCode : undefined;
}

declare global {
  var scentoraS15PreviewPool: Pool | undefined;
}

/**
 * Returns a process-local, deliberately tiny Node pg pool. Its config is only
 * read after the route has established that this is an enabled Preview.
 */
export function getS15PreviewRuntimePool(
  environment: NodeJS.ProcessEnv = process.env,
): S15RuntimePool {
  const config = parseS15PreviewEnvironment(environment);

  if (!globalThis.scentoraS15PreviewPool) {
    const pool = new Pool({
      connectionString: config.runtimeDatabaseUrl,
      max: runtimePoolMax,
      idleTimeoutMillis: runtimePoolIdleTimeoutMilliseconds,
      // A five-second acquire budget was too short for the observed Vercel
      // concurrent cold/warm connection path. Ten seconds is the existing
      // bounded fixture-admin budget; it does not add privileges or increase
      // the number of connections a runtime instance may open.
      connectionTimeoutMillis: runtimePoolConnectionTimeoutMilliseconds,
      application_name: "scentora-o013-s15-preview",
      ssl: {
        ca: config.runtimeDatabaseCaCertificate,
        rejectUnauthorized: true,
      },
    });
    // node-postgres destroys an idle client after emitting this event. An
    // explicit handler prevents an otherwise unhandled EventEmitter error
    // from terminating a serverless instance; only a fixed code is logged.
    pool.on("error", () => {
      console.error({
        event: "o013_s15_idle_runtime_client_failed",
        safetyCode: "runtime_idle_connection_terminated",
      });
    });
    globalThis.scentoraS15PreviewPool = pool;
  }

  return globalThis.scentoraS15PreviewPool as unknown as S15RuntimePool;
}

/**
 * Executes one bounded, read-only probe. No user or organization identifier
 * from request input can reach transaction context; organization selection is
 * derived from the verified Auth subject's sole active PoC membership.
 */
export async function executeS15PreviewProbe(input: {
  readonly actorId: string;
  readonly config: S15PreviewEnvironment;
  readonly pool: S15RuntimePool;
  readonly request: S15ProbeRequest;
  /** Test-only deterministic substitute; never populated from request input. */
  readonly waitForRuntimeConnectionRetry?: RuntimeConnectionRetryDelay;
}): Promise<S15PreviewProbeResult> {
  const actorId = actorIdSchema.parse(input.actorId);
  const client = await connectRuntimeClient(
    input.pool,
    input.waitForRuntimeConnectionRetry ?? waitForRuntimeConnectionRetry,
  );
  let transactionOpen = false;
  let discardClient = false;

  try {
    // Prove the restricted LOGIN role has no direct table access on the exact
    // client that will carry the transaction. The prior implementation used a
    // separate pool checkout per request, doubling connection pressure under
    // concurrency and allowing the check and transaction to use different
    // pooler connections.
    await verifyDirectLoginIsDenied(client);

    let outcome: S15ProbeOutcome;
    let visibleOrganizationIds: readonly string[];

    try {
      await runAtTransactionContextStage(
        "transaction_context_initialization_failed",
        "The S-15 transaction context could not be initialized safely.",
        () => client.query("BEGIN"),
      );
      transactionOpen = true;
      await installActorContext(client, actorId);
      const organizationId = await resolveSoleActiveOrganization(client, actorId);
      await installOrganizationContextAndAssertMembership(client, organizationId);

      ({ outcome, visibleOrganizationIds } = await executeReadOnlyScenario(
        client,
        organizationId,
        input.request,
      ));
      await runAtTransactionContextStage(
        "transaction_commit_failed",
        "The S-15 transaction could not be committed safely.",
        () => client.query("COMMIT"),
      );
      transactionOpen = false;
    } catch (error) {
      if (!transactionOpen) {
        throw error;
      }

      try {
        await client.query("ROLLBACK");
        transactionOpen = false;
      } catch {
        discardClient = true;
        throw new S15RuntimeSafetyError(
          "rollback_cleanup_failed",
          "The S-15 transaction could not be rolled back safely.",
        );
      }

      if (error instanceof ExpectedProbeDenial) {
        outcome = "denied";
        visibleOrganizationIds = [];
      } else if (error instanceof ExpectedProbeRollback) {
        outcome = "rolled_back";
        visibleOrganizationIds = [];
      } else {
        discardClient = true;
        throw error;
      }
    }

    const transactionContextAfter = await readClearedTransactionContext(client);
    const namedPreparedStatementCount = await readNamedPreparedStatementCount(client);

    return Object.freeze({
      databaseProjectRef: input.config.projectRef,
      directRuntimeLoginDenied: true,
      namedPreparedStatementCount,
      outcome,
      runtimePoolMax,
      transactionContextAfter,
      visibleOrganizationIds,
    });
  } catch (error) {
    discardClient = true;
    if (transactionOpen) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // Releasing with an error below destroys this client rather than
        // allowing a potentially contaminated connection to be reused.
      }
    }
    throw error;
  } finally {
    client.release(discardClient ? new Error("Discard unsafe S-15 database client") : undefined);
  }
}

async function connectRuntimeClient(
  pool: S15RuntimePool,
  waitForRetry: RuntimeConnectionRetryDelay,
): Promise<RuntimeClient> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= runtimeConnectionMaxAttempts; attempt += 1) {
    try {
      return await pool.connect();
    } catch (error) {
      lastError = error;
      const safetyCode = classifyRuntimeConnectionError(error);
      if (!shouldRetryRuntimeConnection(safetyCode) || attempt === runtimeConnectionMaxAttempts) {
        throw new S15RuntimeSafetyError(
          safetyCode,
          "The S-15 runtime database client could not be acquired safely.",
        );
      }

      await waitForRetry(runtimeConnectionRetryDelayMilliseconds * attempt);
    }
  }

  // The loop either returns or throws. This preserves fail-closed behavior if
  // a future refactor changes the loop's termination condition.
  throw new S15RuntimeSafetyError(
    classifyRuntimeConnectionError(lastError),
    "The S-15 runtime database client could not be acquired safely.",
  );
}

async function verifyDirectLoginIsDenied(client: RuntimeClient): Promise<void> {
  try {
    await client.query("SELECT 1 FROM o013_poc.tenant_records LIMIT 1");
    throw new S15RuntimeSafetyError(
      "direct_login_granted",
      "The S-15 app login unexpectedly has direct table access.",
    );
  } catch (error) {
    if (isInsufficientPrivilegeError(error)) {
      return;
    }
    if (error instanceof S15RuntimeSafetyError) {
      throw error;
    }
    throw new S15RuntimeSafetyError(
      "direct_login_check_unavailable",
      "The S-15 app login denial could not be verified safely.",
    );
  }
}

async function installActorContext(client: RuntimeClient, actorId: string): Promise<void> {
  await runAtTransactionContextStage(
    "transaction_context_initialization_failed",
    "The S-15 actor context could not be initialized safely.",
    async () => {
      await client.query(`SET LOCAL ROLE ${runtimeRole}`);
      await client.query("SELECT set_config($1, $2, true)", [
        "request.jwt.claims",
        JSON.stringify({ role: "authenticated", sub: actorId }),
      ]);
    },
  );
}

async function resolveSoleActiveOrganization(
  client: RuntimeClient,
  actorId: string,
): Promise<string> {
  let result: QueryResult<{ organization_id: string }>;
  try {
    result = await client.query<{ organization_id: string }>(
      `
      SELECT organization_id
      FROM o013_poc.organization_members
      WHERE user_id = $1
        AND is_active
      ORDER BY organization_id
      LIMIT 2
    `,
      [actorId],
    );
  } catch {
    throw new S15RuntimeSafetyError(
      "transaction_context_initialization_failed",
      "The S-15 active membership could not be resolved safely.",
    );
  }

  if (result.rows.length !== 1 || !result.rows[0]?.organization_id) {
    throw new ExpectedProbeDenial();
  }

  return result.rows[0].organization_id;
}

async function installOrganizationContextAndAssertMembership(
  client: RuntimeClient,
  organizationId: string,
): Promise<void> {
  try {
    await client.query("SELECT set_config($1, $2, true)", ["app.organization_id", organizationId]);
    await client.query("SELECT o013_poc.assert_active_membership()");
  } catch (error) {
    if (isInsufficientPrivilegeError(error)) {
      throw new ExpectedProbeDenial();
    }
    throw new S15RuntimeSafetyError(
      "transaction_context_initialization_failed",
      "The S-15 organization context could not be initialized safely.",
    );
  }
}

async function executeReadOnlyScenario(
  client: RuntimeClient,
  organizationId: string,
  request: S15ProbeRequest,
): Promise<{ outcome: "ok"; visibleOrganizationIds: readonly string[] }> {
  if (request.scenario === "forced_failure") {
    await listVisibleOrganizationIds(client);
    throw new ExpectedProbeRollback();
  }

  if (request.scenario === "cross_tenant_write") {
    assertExpectedCrossTenantFixture(organizationId, request.targetRecordId);
    // This endpoint performs no writes. The operation is refused before any
    // mutation path is selected; remote RLS write denial is covered by S-02.
    throw new ExpectedProbeDenial();
  }

  if (request.scenario === "cross_tenant_read") {
    assertExpectedCrossTenantFixture(organizationId, request.targetRecordId);
    const result = await runAtTransactionContextStage(
      "transaction_context_initialization_failed",
      "The S-15 tenant-isolation probe could not be executed safely.",
      () =>
        client.query<{ organization_id: string }>(
          "SELECT organization_id FROM o013_poc.tenant_records WHERE id = $1",
          [request.targetRecordId],
        ),
    );

    if (result.rows.length !== 0) {
      throw new S15RuntimeSafetyError(
        "cross_tenant_row_visible",
        "The S-15 probe observed a cross-tenant row.",
      );
    }

    throw new ExpectedProbeDenial();
  }

  return {
    outcome: "ok",
    visibleOrganizationIds: await runAtTransactionContextStage(
      "transaction_context_initialization_failed",
      "The S-15 tenant-isolation probe could not be executed safely.",
      () => listVisibleOrganizationIds(client),
    ),
  };
}

function assertExpectedCrossTenantFixture(organizationId: string, targetRecordId: string): void {
  const expectedTargetId =
    organizationId === organizationA
      ? tenantRecordB
      : organizationId === organizationB
        ? tenantRecordA
        : undefined;

  if (targetRecordId !== expectedTargetId) {
    throw new ExpectedProbeDenial();
  }
}

async function listVisibleOrganizationIds(client: RuntimeClient): Promise<readonly string[]> {
  const result = await client.query<{ organization_id: string }>(
    "SELECT organization_id FROM o013_poc.tenant_records ORDER BY organization_id",
  );

  return result.rows.map((row) => row.organization_id);
}

async function readClearedTransactionContext(
  client: RuntimeClient,
): Promise<Readonly<{ claims: null; organizationId: null }>> {
  let result: QueryResult<{ claims: string | null; organization_id: string | null }>;
  try {
    result = await client.query<{ claims: string | null; organization_id: string | null }>(`
    SELECT
      nullif(current_setting('request.jwt.claims', true), '') AS claims,
      nullif(current_setting('app.organization_id', true), '') AS organization_id
  `);
  } catch {
    throw new S15RuntimeSafetyError(
      "transaction_context_not_cleared",
      "The S-15 transaction cleanup could not be verified safely.",
    );
  }
  const context = result.rows[0];

  if (context?.claims !== null || context?.organization_id !== null) {
    throw new S15RuntimeSafetyError(
      "transaction_context_not_cleared",
      "The S-15 transaction context was not cleared before reuse.",
    );
  }

  return Object.freeze({ claims: null, organizationId: null });
}

async function readNamedPreparedStatementCount(client: RuntimeClient): Promise<0> {
  let result: QueryResult<{ count: number }>;
  try {
    result = await client.query<{ count: number }>(
      "SELECT count(*)::integer AS count FROM pg_prepared_statements",
    );
  } catch {
    throw new S15RuntimeSafetyError(
      "prepared_statement_check_unavailable",
      "The S-15 prepared-statement state could not be verified safely.",
    );
  }
  const count = result.rows[0]?.count;

  if (count !== 0) {
    throw new S15RuntimeSafetyError(
      "named_prepared_statement_detected",
      "The S-15 connection used named prepared statements.",
    );
  }

  return 0;
}

function isInsufficientPrivilegeError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "42501";
}

function classifyRuntimeConnectionError(
  error: unknown,
): Extract<
  S15RuntimeSafetyCode,
  | "runtime_connection_acquisition_timeout"
  | "runtime_connection_rejected"
  | "runtime_connection_terminated"
  | "runtime_connection_unavailable"
> {
  const code = readErrorCode(error);
  const message = readErrorMessage(error);

  if (code === "53300" || code === "08004") return "runtime_connection_rejected";
  if (
    code === "ETIMEDOUT" ||
    /timeout exceeded when trying to connect|connection timeout|timed out/i.test(message)
  ) {
    return "runtime_connection_acquisition_timeout";
  }
  if (
    code === "08006" ||
    code === "57P01" ||
    /connection (?:terminated|reset)|socket (?:closed|hang up)|econnreset/i.test(message)
  ) {
    return "runtime_connection_terminated";
  }
  return "runtime_connection_unavailable";
}

function shouldRetryRuntimeConnection(
  safetyCode: ReturnType<typeof classifyRuntimeConnectionError>,
): boolean {
  return safetyCode !== "runtime_connection_unavailable";
}

function readErrorCode(error: unknown): string | undefined {
  return typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
    ? error.code
    : undefined;
}

function readErrorMessage(error: unknown): string {
  return typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
    ? error.message
    : "";
}

function waitForRuntimeConnectionRetry(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function runAtTransactionContextStage<T>(
  safetyCode: Extract<
    S15RuntimeSafetyCode,
    "transaction_commit_failed" | "transaction_context_initialization_failed"
  >,
  message: string,
  operation: () => Promise<T>,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (
      error instanceof ExpectedProbeDenial ||
      error instanceof ExpectedProbeRollback ||
      error instanceof S15RuntimeSafetyError
    ) {
      throw error;
    }
    throw new S15RuntimeSafetyError(safetyCode, message);
  }
}
