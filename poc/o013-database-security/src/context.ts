import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Pool, PoolClient } from "pg";
import { z } from "zod";
import { roles } from "./constants.js";
import type * as schema from "./schema.js";
import { verifiedIdentitySchema, type VerifiedIdentity } from "./auth.js";

const requestedTenantSchema = z.object({ organizationId: z.string().uuid() });

export type TenantContext = VerifiedIdentity & z.infer<typeof requestedTenantSchema>;
export type TenantDatabase = NodePgDatabase<typeof schema>;

/**
 * Establishes context only after a server-side Auth verifier produced the
 * identity. `SET LOCAL` is mandatory: transaction poolers may reuse a backend
 * connection for another request after COMMIT or ROLLBACK.
 *
 * This is not evidence that a direct PostgreSQL credential is an end-user
 * identity. The caller of this function is the trusted server boundary.
 */
export async function withTenantTransaction<T>(
  pool: Pool,
  identity: VerifiedIdentity,
  requestedTenant: { organizationId: string },
  operation: (db: TenantDatabase, context: TenantContext) => Promise<T>,
): Promise<T> {
  const context = {
    ...verifiedIdentitySchema.parse(identity),
    ...requestedTenantSchema.parse(requestedTenant),
  };
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await installTransactionContext(client, context);
    await assertActiveMembership(client);

    const db = drizzle<typeof schema, PoolClient>(client);
    const result = await operation(db, context);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await safeRollback(client);
    throw error;
  } finally {
    client.release();
  }
}

export async function installTransactionContext(client: PoolClient, context: TenantContext): Promise<void> {
  await client.query(`SET LOCAL ROLE ${roles.runtime}`);
  await client.query("SELECT set_config($1, $2, true)", [
    "request.jwt.claims",
    JSON.stringify({ sub: context.userId, role: "authenticated" }),
  ]);
  await client.query("SELECT set_config($1, $2, true)", ["app.organization_id", context.organizationId]);
}

async function assertActiveMembership(client: PoolClient): Promise<void> {
  const result = await client.query("SELECT o013_poc.assert_active_membership()");
  if (result.rowCount !== 1) {
    throw new Error("Active tenant membership is required.");
  }
}

async function safeRollback(client: PoolClient): Promise<void> {
  try {
    await client.query("ROLLBACK");
  } catch {
    // Nothing else is safe to do. The client is still released to the pool.
  }
}

export async function readVisibleTenantContext(pool: Pool): Promise<{ claims: string | null; organizationId: string | null }> {
  const result = await pool.query<{ claims: string | null; organization_id: string | null }>(`
    select
      nullif(current_setting('request.jwt.claims', true), '') as claims,
      nullif(current_setting('app.organization_id', true), '') as organization_id
  `);
  return { claims: result.rows[0]?.claims ?? null, organizationId: result.rows[0]?.organization_id ?? null };
}
