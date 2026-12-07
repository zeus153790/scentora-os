import { boolean, jsonb, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const poc = pgSchema("o013_poc");

export const organizations = poc.table("organizations", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull(),
});

export const organizationMembers = poc.table("organization_members", {
  organizationId: uuid("organization_id").notNull(),
  userId: uuid("user_id").notNull(),
  isActive: boolean("is_active").notNull(),
});

export const tenantRecords = poc.table("tenant_records", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull(),
  label: text("label").notNull(),
  createdBy: uuid("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

export const auditEntries = poc.table("audit_entries", {
  id: uuid("id").primaryKey(),
  organizationId: uuid("organization_id").notNull(),
  actorUserId: uuid("actor_user_id").notNull(),
  action: text("action").notNull(),
  targetRecordId: uuid("target_record_id").notNull(),
  metadata: jsonb("metadata").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
});
