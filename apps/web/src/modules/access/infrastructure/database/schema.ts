import {
  boolean,
  foreignKey,
  index,
  jsonb,
  pgSchema,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const appSchema = pgSchema("app");

export const membershipStatus = appSchema.enum("membership_status", [
  "active",
  "inactive",
  "revoked",
]);
export const permissionOverrideEffect = appSchema.enum("permission_override_effect", [
  "ALLOW",
  "DENY",
]);
export const auditOutcome = appSchema.enum("audit_outcome", ["allowed", "denied", "failed"]);
export const idempotencyStatus = appSchema.enum("idempotency_status", [
  "in_progress",
  "completed",
  "failed",
]);

export const organizations = appSchema.table(
  "organizations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    slug: varchar("slug", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("organizations_slug_unique").on(table.slug)],
);

export const profiles = appSchema.table("profiles", {
  userId: uuid("user_id").primaryKey(),
  displayName: text("display_name").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
});

export const organizationMemberships = appSchema.table(
  "organization_memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull(),
    userId: uuid("user_id").notNull(),
    status: membershipStatus("status").default("active").notNull(),
    expiresAt: timestamp("expires_at", { mode: "date", withTimezone: true }),
    revokedAt: timestamp("revoked_at", { mode: "date", withTimezone: true }),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId],
      foreignColumns: [organizations.id],
      name: "organization_memberships_organization_id_organizations_id_fk",
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [profiles.userId],
      name: "organization_memberships_user_id_profiles_user_id_fk",
    }),
    unique("organization_memberships_organization_user_unique").on(
      table.organizationId,
      table.userId,
    ),
    unique("organization_memberships_organization_id_id_unique").on(table.organizationId, table.id),
    index("organization_memberships_user_active_lookup_index").on(
      table.userId,
      table.organizationId,
      table.status,
      table.expiresAt,
    ),
  ],
);

export const roles = appSchema.table(
  "roles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull(),
    key: varchar("key", { length: 80 }).notNull(),
    name: text("name").notNull(),
    description: text("description"),
    isSystem: boolean("is_system").default(false).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId],
      foreignColumns: [organizations.id],
      name: "roles_organization_id_organizations_id_fk",
    }),
    unique("roles_organization_key_unique").on(table.organizationId, table.key),
    unique("roles_organization_id_id_unique").on(table.organizationId, table.id),
  ],
);

export const permissions = appSchema.table(
  "permissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: varchar("key", { length: 120 }).notNull(),
    domain: varchar("domain", { length: 80 }).notNull(),
    description: text("description").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("permissions_key_unique").on(table.key)],
);

export const rolePermissions = appSchema.table(
  "role_permissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull(),
    roleId: uuid("role_id").notNull(),
    permissionId: uuid("permission_id").notNull(),
    grantedBy: uuid("granted_by").notNull(),
    grantedAt: timestamp("granted_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
    revokedAt: timestamp("revoked_at", { mode: "date", withTimezone: true }),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId, table.roleId],
      foreignColumns: [roles.organizationId, roles.id],
      name: "role_permissions_organization_role_fk",
    }),
    foreignKey({
      columns: [table.permissionId],
      foreignColumns: [permissions.id],
      name: "role_permissions_permission_id_permissions_id_fk",
    }),
    unique("role_permissions_role_permission_unique").on(table.roleId, table.permissionId),
  ],
);

export const userRoles = appSchema.table(
  "user_roles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull(),
    userId: uuid("user_id").notNull(),
    roleId: uuid("role_id").notNull(),
    assignedBy: uuid("assigned_by").notNull(),
    assignedAt: timestamp("assigned_at", { mode: "date", withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { mode: "date", withTimezone: true }),
    revokedAt: timestamp("revoked_at", { mode: "date", withTimezone: true }),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId, table.userId],
      foreignColumns: [organizationMemberships.organizationId, organizationMemberships.userId],
      name: "user_roles_organization_user_membership_fk",
    }),
    foreignKey({
      columns: [table.organizationId, table.roleId],
      foreignColumns: [roles.organizationId, roles.id],
      name: "user_roles_organization_role_fk",
    }),
    unique("user_roles_organization_user_role_unique").on(
      table.organizationId,
      table.userId,
      table.roleId,
    ),
    index("user_roles_user_active_lookup_index").on(
      table.organizationId,
      table.userId,
      table.revokedAt,
      table.expiresAt,
    ),
  ],
);

export const userPermissionOverrides = appSchema.table(
  "user_permission_overrides",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull(),
    userId: uuid("user_id").notNull(),
    permissionId: uuid("permission_id").notNull(),
    effect: permissionOverrideEffect("effect").notNull(),
    reason: text("reason").notNull(),
    createdBy: uuid("created_by").notNull(),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp("expires_at", { mode: "date", withTimezone: true }),
    revokedAt: timestamp("revoked_at", { mode: "date", withTimezone: true }),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId, table.userId],
      foreignColumns: [organizationMemberships.organizationId, organizationMemberships.userId],
      name: "user_permission_overrides_organization_user_membership_fk",
    }),
    foreignKey({
      columns: [table.permissionId],
      foreignColumns: [permissions.id],
      name: "user_permission_overrides_permission_id_permissions_id_fk",
    }),
    unique("user_permission_overrides_organization_user_permission_unique").on(
      table.organizationId,
      table.userId,
      table.permissionId,
    ),
    index("user_permission_overrides_user_active_lookup_index").on(
      table.organizationId,
      table.userId,
      table.revokedAt,
      table.expiresAt,
    ),
  ],
);

export const auditLogs = appSchema.table(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull(),
    actorUserId: uuid("actor_user_id"),
    actionKey: varchar("action_key", { length: 160 }).notNull(),
    entityType: varchar("entity_type", { length: 120 }).notNull(),
    entityId: uuid("entity_id"),
    outcome: auditOutcome("outcome").notNull(),
    reason: text("reason"),
    beforeData: jsonb("before_data"),
    afterData: jsonb("after_data"),
    requestId: uuid("request_id").notNull(),
    metadata: jsonb("metadata").notNull().default({}),
    occurredAt: timestamp("occurred_at", { mode: "date", withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId],
      foreignColumns: [organizations.id],
      name: "audit_logs_organization_id_organizations_id_fk",
    }),
    index("audit_logs_organization_occurred_at_index").on(table.organizationId, table.occurredAt),
    index("audit_logs_actor_occurred_at_index").on(table.actorUserId, table.occurredAt),
  ],
);

export const idempotencyKeys = appSchema.table(
  "idempotency_keys",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull(),
    actorUserId: uuid("actor_user_id").notNull(),
    key: varchar("key", { length: 160 }).notNull(),
    requestFingerprint: varchar("request_fingerprint", { length: 128 }).notNull(),
    status: idempotencyStatus("status").default("in_progress").notNull(),
    responseData: jsonb("response_data"),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { mode: "date", withTimezone: true }),
  },
  (table) => [
    foreignKey({
      columns: [table.organizationId, table.actorUserId],
      foreignColumns: [organizationMemberships.organizationId, organizationMemberships.userId],
      name: "idempotency_keys_organization_actor_membership_fk",
    }),
    uniqueIndex("idempotency_keys_organization_actor_key_unique").on(
      table.organizationId,
      table.actorUserId,
      table.key,
    ),
  ],
);
