import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { auditEntries, tenantRecords } from "./schema.js";
import type { TenantContext, TenantDatabase } from "./context.js";

export async function listVisibleTenantRecords(db: TenantDatabase) {
  return db.select().from(tenantRecords).orderBy(tenantRecords.label);
}

/** One transaction creates the business record and its immutable attribution. */
export async function createTenantRecordWithAudit(
  db: TenantDatabase,
  context: TenantContext,
  label: string,
): Promise<string> {
  const recordId = randomUUID();
  const auditId = randomUUID();

  await db.insert(tenantRecords).values({
    id: recordId,
    organizationId: context.organizationId,
    label,
    createdBy: context.userId,
    createdAt: new Date(),
  });
  await db.insert(auditEntries).values({
    id: auditId,
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "tenant_record.created",
    targetRecordId: recordId,
    metadata: { source: "o013-poc" },
    occurredAt: new Date(),
  });

  return recordId;
}
