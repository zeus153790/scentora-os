import { eq } from "drizzle-orm";
import { createRuntimePool } from "../src/pool.js";
import { fixtures } from "../src/constants.js";
import { readVisibleTenantContext, withTenantTransaction } from "../src/context.js";
import { listVisibleTenantRecords } from "../src/records.js";
import { tenantRecords } from "../src/schema.js";
import {
  assertRemotePoolerTestAllowed,
  requireRuntimeDatabaseUrl,
} from "../src/config.js";

assertRemotePoolerTestAllowed();
const pool = createRuntimePool(requireRuntimeDatabaseUrl(), 1);

try {
  let directLoginDenied = false;
  try {
    await pool.query("SELECT * FROM o013_poc.tenant_records");
  } catch (error) {
    if ((error as { code?: string }).code === "42501") directLoginDenied = true;
    else throw error;
  }
  if (!directLoginDenied) {
    throw new Error("The app login unexpectedly has direct tenant_records access without SET LOCAL ROLE.");
  }

  const aRows = await withTenantTransaction(
    pool,
    { userId: fixtures.userA },
    { organizationId: fixtures.organizationA },
    listVisibleTenantRecords,
  );
  const bRows = await withTenantTransaction(
    pool,
    { userId: fixtures.userB },
    { organizationId: fixtures.organizationB },
    listVisibleTenantRecords,
  );

  let crossTenantMutationResult: { updated: { id: string }[]; deleted: { id: string }[] } | undefined;
  await withTenantTransaction(
    pool,
    { userId: fixtures.userA },
    { organizationId: fixtures.organizationA },
    async (db) => {
      const updated = await db
        .update(tenantRecords)
        .set({ label: "B-only record" })
        .where(eq(tenantRecords.id, fixtures.tenantRecordB))
        .returning({ id: tenantRecords.id });
      const deleted = await db
        .delete(tenantRecords)
        .where(eq(tenantRecords.id, fixtures.tenantRecordB))
        .returning({ id: tenantRecords.id });
      crossTenantMutationResult = { updated, deleted };
      throw new Error("forced cross-tenant probe rollback");
    },
  ).then(
    () => {
      throw new Error("The cross-tenant mutation probe unexpectedly committed.");
    },
    (error) => {
      if (!(error instanceof Error) || error.message !== "forced cross-tenant probe rollback") throw error;
    },
  );
  if (!crossTenantMutationResult || crossTenantMutationResult.updated.length !== 0 || crossTenantMutationResult.deleted.length !== 0) {
    throw new Error("The runtime role observed a cross-tenant mutation despite RLS.");
  }

  await withTenantTransaction(
    pool,
    { userId: fixtures.inactiveUser },
    { organizationId: fixtures.organizationA },
    listVisibleTenantRecords,
  ).then(
    () => {
      throw new Error("An inactive application membership unexpectedly opened a runtime transaction.");
    },
    (error) => {
      if (!(error instanceof Error) || !/active membership/i.test(error.message)) throw error;
    },
  );

  await withTenantTransaction(
    pool,
    { userId: fixtures.userA },
    { organizationId: fixtures.organizationA },
    async () => {
      throw new Error("forced pooler rollback");
    },
  ).then(
    () => {
      throw new Error("The forced pooler rollback unexpectedly committed.");
    },
    (error) => {
      if (!(error instanceof Error) || error.message !== "forced pooler rollback") throw error;
    },
  );

  const bRowsAfterRollback = await withTenantTransaction(
    pool,
    { userId: fixtures.userB },
    { organizationId: fixtures.organizationB },
    listVisibleTenantRecords,
  );
  const outsideTransaction = await readVisibleTenantContext(pool);
  const preparedStatements = await pool.query<{ count: number }>("SELECT count(*)::integer AS count FROM pg_prepared_statements");

  if (aRows.some((row) => row.organizationId !== fixtures.organizationA)) {
    throw new Error("Organization A observed a record outside its tenant.");
  }
  if (bRows.some((row) => row.organizationId !== fixtures.organizationB)) {
    throw new Error("Organization B observed a record outside its tenant.");
  }
  if (bRowsAfterRollback.some((row) => row.organizationId !== fixtures.organizationB)) {
    throw new Error("Organization B observed tenant context after the failed Organization A request.");
  }
  if (outsideTransaction.claims !== null || outsideTransaction.organizationId !== null) {
    throw new Error("Transaction-local identity context leaked after request completion.");
  }
  if (preparedStatements.rows[0]?.count !== 0) {
    throw new Error("The pooler smoke test observed unexpected named server-side prepared statements.");
  }

  console.log(
    "Pooler smoke test passed: direct app access, cross-tenant mutations, and inactive membership were denied; sequential and rollback paths stayed tenant-isolated; local context cleared; no named prepared statements observed.",
  );
} finally {
  await pool.end();
}
