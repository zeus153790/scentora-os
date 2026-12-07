import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { Pool, type PoolClient } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fixtures, roles } from "../src/constants.js";
import { readVisibleTenantContext, withTenantTransaction } from "../src/context.js";
import { resetPocSchema } from "../src/migrations.js";
import { createRuntimePool } from "../src/pool.js";
import { createTenantRecordWithAudit, listVisibleTenantRecords } from "../src/records.js";
import { auditEntries, tenantRecords } from "../src/schema.js";

const adminConnection = process.env.POC_ADMIN_DATABASE_URL;
const integration = canRunLocalIntegration() ? describe : describe.skip;

integration("O-013 PostgreSQL isolation and transaction proof", () => {
  let pool: Pool;

  beforeAll(async () => {
    await resetPocSchema();
    pool = createRuntimePool(adminConnection!, 2);
  });

  afterAll(async () => {
    await pool?.end();
  });

  it("allows each organization to read only its own records", async () => {
    const aRows = await listAs(fixtures.userA, fixtures.organizationA);
    const bRows = await listAs(fixtures.userB, fixtures.organizationB);

    expect(aRows.map((row) => row.label)).toEqual(["A-only record"]);
    expect(bRows.map((row) => row.label)).toEqual(["B-only record"]);
  });

  it("denies cross-tenant read, update and delete", async () => {
    const bId = "20000000-0000-4000-8000-0000000000b1";
    const result = await withTenantTransaction(
      pool,
      { userId: fixtures.userA },
      { organizationId: fixtures.organizationA },
      async (db) => {
        const visible = await listVisibleTenantRecords(db);
        const updated = await db
          .update(tenantRecords)
          .set({ label: "forbidden cross-tenant update" })
          .where(eq(tenantRecords.id, bId))
          .returning({ id: tenantRecords.id });
        const deleted = await db
          .delete(tenantRecords)
          .where(eq(tenantRecords.id, bId))
          .returning({ id: tenantRecords.id });
        return { visible, updated, deleted };
      },
    );

    expect(result.visible.map((row) => row.id)).not.toContain(bId);
    expect(result.updated).toEqual([]);
    expect(result.deleted).toEqual([]);
  });

  it("denies missing, mismatched and inactive identity context", async () => {
    const missing = await rawAsRuntime(undefined, undefined, async (client) => {
      return client.query("SELECT * FROM o013_poc.tenant_records");
    });
    expect(missing.rowCount).toBe(0);

    await expect(listAs(fixtures.userA, fixtures.organizationB)).rejects.toThrow(/active membership/i);
    await expect(listAs(fixtures.inactiveUser, fixtures.organizationA)).rejects.toThrow(/active membership/i);
  });

  it("prevents an untrusted database role from obtaining table access", async () => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(`SET LOCAL ROLE ${roles.untrusted}`);
      await expect(client.query("SELECT * FROM o013_poc.tenant_records")).rejects.toMatchObject({ code: "42501" });
      await client.query("ROLLBACK");
    } finally {
      client.release();
    }
  });

  it("rolls back a failed record-and-audit operation atomically", async () => {
    const rollbackLabel = `must-roll-back-${randomUUID()}`;
    await expect(
      withTenantTransaction(pool, { userId: fixtures.userA }, { organizationId: fixtures.organizationA }, async (db, context) => {
        await createTenantRecordWithAudit(db, context, rollbackLabel);
        throw new Error("forced rollback");
      }),
    ).rejects.toThrow("forced rollback");

    const visible = await listAs(fixtures.userA, fixtures.organizationA);
    expect(visible.some((record) => record.label === rollbackLabel)).toBe(false);
  });

  it("records a tenant-scoped audit entry in the same successful transaction", async () => {
    const label = `audited-${randomUUID()}`;
    const recordId = await withTenantTransaction(
      pool,
      { userId: fixtures.userA },
      { organizationId: fixtures.organizationA },
      (db, context) => createTenantRecordWithAudit(db, context, label),
    );

    const audit = await withTenantTransaction(
      pool,
      { userId: fixtures.userA },
      { organizationId: fixtures.organizationA },
      (db) => db.select().from(auditEntries).where(eq(auditEntries.targetRecordId, recordId)),
    );
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      organizationId: fixtures.organizationA,
      actorUserId: fixtures.userA,
      action: "tenant_record.created",
    });
  });

  it("does not leak transaction-local identity over concurrent or reused pooled connections", async () => {
    const [aRows, bRows] = await Promise.all([
      listAs(fixtures.userA, fixtures.organizationA),
      listAs(fixtures.userB, fixtures.organizationB),
    ]);
    expect(aRows.every((record) => record.organizationId === fixtures.organizationA)).toBe(true);
    expect(bRows.every((record) => record.organizationId === fixtures.organizationB)).toBe(true);

    const afterReuse = await readVisibleTenantContext(pool);
    expect(afterReuse).toEqual({ claims: null, organizationId: null });
  });

  it("demonstrates why direct self-set JWT claims are not accepted as identity proof", async () => {
    const forged = await rawAsRuntime(fixtures.userB, fixtures.organizationB, async (client) => {
      return client.query<{ label: string }>("SELECT label FROM o013_poc.tenant_records ORDER BY label");
    });

    // This is an adversarial demonstration, not a success condition for
    // user-context Drizzle. A holder of a direct runtime credential can set
    // a syntactically valid GUC, so the production design must authenticate at
    // the Next.js boundary and keep the credential server-only.
    expect(forged.rows.map((row) => row.label)).toEqual(["B-only record"]);
  });

  async function listAs(userId: string, organizationId: string) {
    return withTenantTransaction(pool, { userId }, { organizationId }, listVisibleTenantRecords);
  }

  async function rawAsRuntime<T>(
    userId: string | undefined,
    organizationId: string | undefined,
    operation: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(`SET LOCAL ROLE ${roles.runtime}`);
      if (userId) {
        await client.query("SELECT set_config($1, $2, true)", [
          "request.jwt.claims",
          JSON.stringify({ sub: userId, role: "authenticated" }),
        ]);
      }
      if (organizationId) {
        await client.query("SELECT set_config($1, $2, true)", ["app.organization_id", organizationId]);
      }
      const result = await operation(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
});

function canRunLocalIntegration(): boolean {
  if (!adminConnection || process.env.POC_ALLOW_DATABASE_MUTATION !== "true") return false;
  if (process.env.POC_RUN_LOCAL_INTEGRATION_TESTS !== "true") return false;

  const target = new URL(adminConnection);
  return ["localhost", "127.0.0.1", "::1"].includes(target.hostname) && target.pathname === "/scentora_o013_poc";
}
