import { describe, expect, it } from "vitest";

import type { S15PreviewEnvironment } from "@/lib/env/s15-preview";
import {
  executeS15PreviewProbe,
  getS15RuntimeSafetyCode,
  s15ProbeRequestSchema,
  type S15RuntimePool,
} from "@/modules/access/infrastructure/database/s15-preview-runtime";

const organizationA = "00000000-0000-4000-8000-0000000000a1";
const organizationB = "00000000-0000-4000-8000-0000000000b1";
const tenantRecordA = "20000000-0000-4000-8000-0000000000a1";
const tenantRecordB = "20000000-0000-4000-8000-0000000000b1";
const userA = "10000000-0000-4000-8000-0000000000a1";

const config: S15PreviewEnvironment = {
  deploymentId: "dpl_preview_fixture",
  probeSecret: "s".repeat(20),
  projectRef: "ealodyrihetjeolwfwgz",
  runtimeDatabaseCaCertificate: "certificate",
  runtimeDatabaseUrl: "postgresql://ignored",
};

describe("S-15 preview runtime probe", () => {
  it("uses a verified actor's sole active membership and clears context after a read", async () => {
    const fixture = createRuntimeFixture({ organizationId: organizationA });

    const result = await executeS15PreviewProbe({
      actorId: userA,
      config,
      pool: fixture.pool,
      request: s15ProbeRequestSchema.parse({ scenario: "read" }),
    });

    expect(result).toMatchObject({
      databaseProjectRef: config.projectRef,
      directRuntimeLoginDenied: true,
      namedPreparedStatementCount: 0,
      outcome: "ok",
      runtimePoolMax: 2,
      transactionContextAfter: { claims: null, organizationId: null },
      visibleOrganizationIds: [organizationA],
    });
    expect(fixture.commands).toContain("SET LOCAL ROLE scentora_o013_runtime");
    expect(fixture.commands).toContain("SELECT 1 FROM o013_poc.tenant_records LIMIT 1");
    expect(fixture.connectCalls).toBe(1);
    expect(fixture.poolQueryCalls).toBe(0);
    expect(fixture.commands).toContain("COMMIT");
    expect(fixture.releaseErrors).toEqual([undefined]);
  });

  it("denies an inactive actor and rolls back before releasing the connection", async () => {
    const fixture = createRuntimeFixture({ organizationId: undefined });

    const result = await executeS15PreviewProbe({
      actorId: userA,
      config,
      pool: fixture.pool,
      request: s15ProbeRequestSchema.parse({ scenario: "read" }),
    });

    expect(result.outcome).toBe("denied");
    expect(result.visibleOrganizationIds).toEqual([]);
    expect(fixture.commands).toContain("ROLLBACK");
    expect(fixture.releaseErrors).toEqual([undefined]);
  });

  it("denies a fixed cross-tenant read and preserves the read-only boundary", async () => {
    const fixture = createRuntimeFixture({ organizationId: organizationA });

    const result = await executeS15PreviewProbe({
      actorId: userA,
      config,
      pool: fixture.pool,
      request: s15ProbeRequestSchema.parse({
        scenario: "cross_tenant_read",
        targetRecordId: tenantRecordB,
      }),
    });

    expect(result.outcome).toBe("denied");
    expect(result.visibleOrganizationIds).toEqual([]);
    expect(fixture.commands).toContain("ROLLBACK");
    expect(fixture.commands.some((command) => /\b(?:INSERT|UPDATE|DELETE)\b/i.test(command))).toBe(
      false,
    );
  });

  it("rolls back a forced failure and destroys a client if cleared context cannot be proven", async () => {
    const rollbackFixture = createRuntimeFixture({ organizationId: organizationB });
    const rollbackResult = await executeS15PreviewProbe({
      actorId: userA,
      config,
      pool: rollbackFixture.pool,
      request: s15ProbeRequestSchema.parse({ scenario: "forced_failure" }),
    });

    expect(rollbackResult.outcome).toBe("rolled_back");
    expect(rollbackFixture.commands).toContain("ROLLBACK");
    expect(rollbackFixture.releaseErrors).toEqual([undefined]);

    const leakyFixture = createRuntimeFixture({
      contextAfter: { claims: '{"sub":"leaked"}', organizationId: organizationA },
      organizationId: organizationA,
    });
    const leakyResult = await executeS15PreviewProbe({
      actorId: userA,
      config,
      pool: leakyFixture.pool,
      request: s15ProbeRequestSchema.parse({ scenario: "read" }),
    }).catch((error: unknown) => error);

    expect(leakyResult).toBeInstanceOf(Error);
    expect(getS15RuntimeSafetyCode(leakyResult)).toBe("transaction_context_not_cleared");
    expect(leakyFixture.releaseErrors).toHaveLength(1);
    expect(leakyFixture.releaseErrors[0]).toBeInstanceOf(Error);
  });

  it("fails closed when the app login unexpectedly receives direct table access", async () => {
    const fixture = createRuntimeFixture({
      directLoginDenied: false,
      organizationId: organizationA,
    });

    const result = await executeS15PreviewProbe({
      actorId: userA,
      config,
      pool: fixture.pool,
      request: s15ProbeRequestSchema.parse({ scenario: "read" }),
    }).catch((error: unknown) => error);

    expect(result).toBeInstanceOf(Error);
    expect(getS15RuntimeSafetyCode(result)).toBe("direct_login_granted");
    expect(fixture.commands).toEqual(["SELECT 1 FROM o013_poc.tenant_records LIMIT 1"]);
    expect(fixture.releaseErrors[0]).toBeInstanceOf(Error);
  });

  it("fails closed without mislabeling a transient direct-login check failure as a grant", async () => {
    const fixture = createRuntimeFixture({
      directLoginError: { code: "08006" },
      organizationId: organizationA,
    });

    const result = await executeS15PreviewProbe({
      actorId: userA,
      config,
      pool: fixture.pool,
      request: s15ProbeRequestSchema.parse({ scenario: "read" }),
    }).catch((error: unknown) => error);

    expect(result).toBeInstanceOf(Error);
    expect(getS15RuntimeSafetyCode(result)).toBe("direct_login_check_unavailable");
    expect(fixture.commands).toEqual(["SELECT 1 FROM o013_poc.tenant_records LIMIT 1"]);
  });

  it("retries one transient connection termination and releases the acquired client", async () => {
    const fixture = createRuntimeFixture({
      connectErrors: [{ code: "08006", message: "connection terminated unexpectedly" }],
      organizationId: organizationA,
    });
    const retryDelays: number[] = [];

    const result = await executeS15PreviewProbe({
      actorId: userA,
      config,
      pool: fixture.pool,
      request: s15ProbeRequestSchema.parse({ scenario: "read" }),
      waitForRuntimeConnectionRetry: async (milliseconds) => {
        retryDelays.push(milliseconds);
      },
    });

    expect(result.outcome).toBe("ok");
    expect(fixture.connectCalls).toBe(2);
    expect(retryDelays).toEqual([100]);
    expect(fixture.releaseErrors).toEqual([undefined]);
  });

  it("retries then fails closed with an acquisition-timeout code", async () => {
    const fixture = createRuntimeFixture({
      connectErrors: [
        { code: "ETIMEDOUT", message: "timeout exceeded when trying to connect" },
        { code: "ETIMEDOUT", message: "timeout exceeded when trying to connect" },
      ],
      organizationId: organizationA,
    });
    const retryDelays: number[] = [];

    const result = await executeS15PreviewProbe({
      actorId: userA,
      config,
      pool: fixture.pool,
      request: s15ProbeRequestSchema.parse({ scenario: "read" }),
      waitForRuntimeConnectionRetry: async (milliseconds) => {
        retryDelays.push(milliseconds);
      },
    }).catch((error: unknown) => error);

    expect(result).toBeInstanceOf(Error);
    expect(getS15RuntimeSafetyCode(result)).toBe("runtime_connection_acquisition_timeout");
    expect(fixture.connectCalls).toBe(2);
    expect(retryDelays).toEqual([100]);
    expect(fixture.releaseErrors).toEqual([]);
  });

  it("retries then fails closed with a connection-termination code", async () => {
    const fixture = createRuntimeFixture({
      connectErrors: [
        { code: "08006", message: "connection terminated unexpectedly" },
        { code: "08006", message: "connection terminated unexpectedly" },
      ],
      organizationId: organizationA,
    });

    const result = await executeS15PreviewProbe({
      actorId: userA,
      config,
      pool: fixture.pool,
      request: s15ProbeRequestSchema.parse({ scenario: "read" }),
      waitForRuntimeConnectionRetry: async () => undefined,
    }).catch((error: unknown) => error);

    expect(result).toBeInstanceOf(Error);
    expect(getS15RuntimeSafetyCode(result)).toBe("runtime_connection_terminated");
    expect(fixture.connectCalls).toBe(2);
    expect(fixture.releaseErrors).toEqual([]);
  });

  it("completes eight concurrent requests without a checked-out-client leak", async () => {
    const fixture = createRuntimeFixture({ organizationId: organizationA });

    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        executeS15PreviewProbe({
          actorId: userA,
          config,
          pool: fixture.pool,
          request: s15ProbeRequestSchema.parse({ scenario: "read" }),
        }),
      ),
    );

    expect(results).toHaveLength(8);
    expect(results.every((result) => result.outcome === "ok")).toBe(true);
    expect(fixture.connectCalls).toBe(8);
    expect(fixture.releaseErrors).toEqual(Array<undefined>(8).fill(undefined));
  });

  it("releases a completed request before the shared pool serves the next request", async () => {
    const fixture = createRuntimeFixture({ organizationId: organizationA });

    await executeS15PreviewProbe({
      actorId: userA,
      config,
      pool: fixture.pool,
      request: s15ProbeRequestSchema.parse({ scenario: "read" }),
    });
    await executeS15PreviewProbe({
      actorId: userA,
      config,
      pool: fixture.pool,
      request: s15ProbeRequestSchema.parse({ scenario: "read" }),
    });

    expect(fixture.connectCalls).toBe(2);
    expect(fixture.releaseErrors).toEqual([undefined, undefined]);
    expect(
      fixture.commands.filter(
        (command) => command === "SELECT 1 FROM o013_poc.tenant_records LIMIT 1",
      ),
    ).toHaveLength(2);
  });

  it("accepts only the documented synthetic cross-tenant fixtures", () => {
    expect(
      s15ProbeRequestSchema.safeParse({
        scenario: "cross_tenant_read",
        targetRecordId: tenantRecordA,
      }).success,
    ).toBe(true);
    expect(
      s15ProbeRequestSchema.safeParse({ scenario: "read", organizationId: organizationA }).success,
    ).toBe(false);
  });
});

function createRuntimeFixture(input: {
  readonly connectErrors?: readonly unknown[];
  readonly connectError?: unknown;
  readonly contextAfter?: { claims: string | null; organizationId: string | null };
  readonly directLoginDenied?: boolean;
  readonly directLoginError?: unknown;
  readonly organizationId: string | undefined;
}): {
  readonly commands: string[];
  readonly connectCalls: number;
  readonly pool: S15RuntimePool;
  readonly poolQueryCalls: number;
  readonly releaseErrors: (Error | undefined)[];
} {
  const commands: string[] = [];
  const releaseErrors: (Error | undefined)[] = [];
  let connectCalls = 0;
  let poolQueryCalls = 0;
  const connectErrors = [
    ...(input.connectErrors ?? (input.connectError ? [input.connectError] : [])),
  ];
  const contextAfter = input.contextAfter ?? { claims: null, organizationId: null };
  const pool: S15RuntimePool = {
    async connect() {
      connectCalls += 1;
      const connectError = connectErrors.shift();
      if (connectError) throw connectError;
      return {
        async query<Row extends Record<string, unknown> = Record<string, unknown>>(
          text: string,
        ): Promise<{ readonly rows: readonly Row[] }> {
          commands.push(compact(text));

          if (text.includes("SELECT 1 FROM o013_poc.tenant_records")) {
            if (input.directLoginError) throw input.directLoginError;
            if (input.directLoginDenied !== false) throw { code: "42501" };
            return { rows: [] as readonly Row[] };
          }

          if (text.includes("FROM o013_poc.organization_members")) {
            return {
              rows: (input.organizationId
                ? [{ organization_id: input.organizationId }]
                : []) as unknown as readonly Row[],
            };
          }
          if (text.includes("WHERE id = $1")) {
            return { rows: [] as readonly Row[] };
          }
          if (text.includes("FROM o013_poc.tenant_records")) {
            return {
              rows: (input.organizationId
                ? [{ organization_id: input.organizationId }]
                : []) as unknown as readonly Row[],
            };
          }
          if (text.includes("current_setting('request.jwt.claims'")) {
            return {
              rows: [
                {
                  claims: contextAfter.claims,
                  organization_id: contextAfter.organizationId,
                },
              ] as unknown as readonly Row[],
            };
          }
          if (text.includes("pg_prepared_statements")) {
            return { rows: [{ count: 0 }] as unknown as readonly Row[] };
          }
          return { rows: [] as readonly Row[] };
        },
        release(error?: Error) {
          releaseErrors.push(error);
        },
      };
    },
    async query(text: string) {
      poolQueryCalls += 1;
      throw new Error(`Unexpected pool-level query: ${text}`);
    },
  };

  return {
    commands,
    get connectCalls() {
      return connectCalls;
    },
    pool,
    get poolQueryCalls() {
      return poolQueryCalls;
    },
    releaseErrors,
  };
}

function compact(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}
