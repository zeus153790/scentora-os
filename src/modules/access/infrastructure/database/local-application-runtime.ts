import "server-only";

import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool, type PoolClient, type QueryResultRow } from "pg";

import * as schema from "@/lib/database/schema";
import { parseApplicationRuntimeEnvironment } from "@/lib/env/local-application";
import {
  AuthorizationError,
  resolveEffectivePermissions,
  type DirectPermissionOverride,
  type PermissionKey,
  type RolePermissionAssignment,
} from "@/modules/access/domain/authorization";
import {
  resolveTenantContext,
  type TenantContext,
  type TrustedMembership,
} from "@/modules/access/domain/tenant-context";
import type { AccessContext } from "@/modules/access/application/access-context";
import type { CatalogTransactionRunner } from "@/modules/catalog/infrastructure/database/catalog-repository";

type RuntimeDatabase = NodePgDatabase<typeof schema>;
type RuntimeContext = Readonly<{
  actorId: string;
  organizationId?: string;
}>;

interface BootstrapStateRow {
  has_organization: boolean;
  profile_is_active: boolean | null;
}

interface MembershipRow {
  expires_at: Date | null;
  organization_id: string;
  revoked_at: Date | null;
  status: "active" | "inactive" | "revoked";
  user_id: string;
}

interface RolePermissionRow {
  expires_at: Date | null;
  is_active: boolean;
  permission_keys: string[];
  revoked_at: Date | null;
}

interface PermissionOverrideRow {
  effect: "ALLOW" | "DENY";
  expires_at: Date | null;
  permission_key: string;
  revoked_at: Date | null;
}

declare global {
  // Pool reuse is deliberate: it bounds connections in local and serverless
  // development. Every operation still begins a transaction and applies SET
  // LOCAL context before it touches tenant records.
  // Every operation still begins a transaction and applies SET LOCAL context.
  var scentoraLocalApplicationPool: Pool | undefined;
}

export class LocalApplicationRuntimeError extends Error {
  public constructor(
    public readonly code: "database_connection_unavailable" | "database_operation_failed",
  ) {
    super("The local application database is unavailable.");
    this.name = "LocalApplicationRuntimeError";
  }
}

export interface LocalApplicationBootstrapState {
  readonly hasOrganization: boolean;
  readonly profileIsActive: boolean | null;
}

/**
 * Resolves only a verified Auth subject and DB membership. A browser may
 * provide an organization selector, but cannot supply an actor or bypass the
 * membership check. With one active membership, local development selects it
 * automatically; multiple memberships require an explicit future workspace
 * selector rather than guessing.
 */
export async function resolveLocalApplicationAccessContext(input: {
  readonly actorId: string;
  readonly requestedOrganizationId?: string;
}): Promise<AccessContext> {
  const identity = await withRuntimeTransaction({ actorId: input.actorId }, async (client) => {
    const [bootstrapState, memberships] = await Promise.all([
      queryOne<BootstrapStateRow>(client, "SELECT * FROM app.runtime_bootstrap_state()"),
      queryMany<MembershipRow>(client, "SELECT * FROM app.runtime_memberships()"),
    ]);

    return { bootstrapState, memberships };
  });

  if (!identity.bootstrapState.profile_is_active) {
    throw new AuthorizationError(
      identity.bootstrapState.has_organization
        ? "An active staff profile is required"
        : "Initial Owner setup is required",
    );
  }

  const memberships = identity.memberships.map(toTrustedMembership);
  const activeMemberships = memberships.filter((membership) => isActiveMembership(membership));
  const selectedOrganizationId =
    input.requestedOrganizationId ??
    (activeMemberships.length === 1 ? activeMemberships[0]?.organizationId : undefined);
  const tenant = resolveTenantContext({
    actorId: input.actorId,
    memberships,
    now: new Date(),
    requestedOrganizationId: selectedOrganizationId,
  });

  const authorization = await withRuntimeTransaction(tenant, async (client) => {
    await client.query("SELECT app.assert_active_runtime_membership()");
    const [roleAssignments, overrides] = await Promise.all([
      queryMany<RolePermissionRow>(
        client,
        "SELECT * FROM app.runtime_role_permission_assignments()",
      ),
      queryMany<PermissionOverrideRow>(client, "SELECT * FROM app.runtime_permission_overrides()"),
    ]);

    return { overrides, roleAssignments };
  });

  return Object.freeze({
    ...tenant,
    effectivePermissions: resolveEffectivePermissions({
      accountIsActive: true,
      now: new Date(),
      overrides: authorization.overrides.map(toDirectPermissionOverride),
      roleAssignments: authorization.roleAssignments.map(toRolePermissionAssignment),
    }),
  });
}

export async function readLocalApplicationBootstrapState(
  actorId: string,
): Promise<LocalApplicationBootstrapState> {
  const state = await withRuntimeTransaction({ actorId }, (client) =>
    queryOne<BootstrapStateRow>(client, "SELECT * FROM app.runtime_bootstrap_state()"),
  );

  return Object.freeze({
    hasOrganization: state.has_organization,
    profileIsActive: state.profile_is_active,
  });
}

/** The catalogue repository receives a transaction already scoped by trusted context. */
export function createLocalCatalogTransactionRunner(
  context: Readonly<TenantContext & { requestId: string }>,
): CatalogTransactionRunner {
  return {
    execute: (operation) =>
      withRuntimeTransaction(context, async (client, database) => {
        await client.query("SELECT app.assert_active_runtime_membership()");
        return operation(database);
      }),
  };
}

export async function runLocalApplicationRead<T>(
  context: TenantContext,
  operation: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return withRuntimeTransaction(context, async (client) => {
    await client.query("SELECT app.assert_active_runtime_membership()");
    return operation(client);
  });
}

export async function bootstrapLocalInitialOwner(input: {
  readonly actorId: string;
  readonly organizationName: string;
  readonly organizationSlug: string;
  readonly ownerDisplayName: string;
  readonly requestId: string;
}): Promise<{ organizationId: string }> {
  return withRuntimeTransaction({ actorId: input.actorId }, async (client) => {
    const result = await client.query<{ organization_id: string }>(
      `SELECT app.bootstrap_initial_owner($1, $2, $3, $4) AS organization_id`,
      [input.ownerDisplayName, input.organizationName, input.organizationSlug, input.requestId],
    );
    const organizationId = result.rows[0]?.organization_id;

    if (!organizationId) {
      throw new LocalApplicationRuntimeError("database_operation_failed");
    }

    return { organizationId };
  });
}

export async function shutdownLocalApplicationPoolForTests(): Promise<void> {
  const pool = globalThis.scentoraLocalApplicationPool;
  globalThis.scentoraLocalApplicationPool = undefined;
  await pool?.end();
}

async function withRuntimeTransaction<T>(
  context: RuntimeContext,
  operation: (client: PoolClient, database: RuntimeDatabase) => Promise<T>,
): Promise<T> {
  const client = await acquireClient();
  let transactionOpen = false;
  let destroyClient = false;

  try {
    await client.query("BEGIN");
    transactionOpen = true;
    await client.query("SET LOCAL ROLE scentora_app_runtime");
    await client.query("SELECT set_config('app.actor_id', $1, true)", [context.actorId]);

    if (context.organizationId) {
      await client.query("SELECT set_config('app.organization_id', $1, true)", [
        context.organizationId,
      ]);
    }

    const result = await operation(client, drizzle(client, { schema }));
    await client.query("COMMIT");
    transactionOpen = false;
    return result;
  } catch (error) {
    if (transactionOpen) {
      try {
        await client.query("ROLLBACK");
      } catch {
        destroyClient = true;
      }
    }

    throw toSafeRuntimeError(error);
  } finally {
    client.release(destroyClient);
  }
}

async function acquireClient(): Promise<PoolClient> {
  try {
    return await getLocalApplicationPool().connect();
  } catch {
    throw new LocalApplicationRuntimeError("database_connection_unavailable");
  }
}

function getLocalApplicationPool(): Pool {
  if (!globalThis.scentoraLocalApplicationPool) {
    const environment = parseApplicationRuntimeEnvironment(process.env);
    globalThis.scentoraLocalApplicationPool = new Pool({
      connectionString: environment.DATABASE_URL,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 10_000,
      max: environment.kind === "development" ? 1 : 2,
      ssl:
        environment.kind === "development"
          ? {
              ca: Buffer.from(environment.DATABASE_CA_CERTIFICATE, "base64").toString("utf8"),
              rejectUnauthorized: true,
            }
          : false,
    });
  }

  return globalThis.scentoraLocalApplicationPool;
}

function isActiveMembership(membership: TrustedMembership): boolean {
  const now = new Date();
  return (
    membership.status === "active" &&
    membership.revokedAt === undefined &&
    (membership.expiresAt === undefined || membership.expiresAt > now)
  );
}

function toTrustedMembership(row: MembershipRow): TrustedMembership {
  return {
    expiresAt: row.expires_at ?? undefined,
    organizationId: row.organization_id,
    revokedAt: row.revoked_at ?? undefined,
    status: row.status,
    userId: row.user_id,
  };
}

function toRolePermissionAssignment(row: RolePermissionRow): RolePermissionAssignment {
  return {
    expiresAt: row.expires_at ?? undefined,
    isActive: row.is_active,
    permissionKeys: row.permission_keys,
    revokedAt: row.revoked_at ?? undefined,
  };
}

function toDirectPermissionOverride(row: PermissionOverrideRow): DirectPermissionOverride {
  return {
    effect: row.effect,
    expiresAt: row.expires_at ?? undefined,
    permissionKey: row.permission_key as PermissionKey,
    revokedAt: row.revoked_at ?? undefined,
  };
}

async function queryMany<T extends QueryResultRow>(
  client: PoolClient,
  query: string,
): Promise<readonly T[]> {
  return (await client.query<T>(query)).rows;
}

async function queryOne<T extends QueryResultRow>(client: PoolClient, query: string): Promise<T> {
  const row = (await client.query<T>(query)).rows[0];

  if (!row) {
    throw new LocalApplicationRuntimeError("database_operation_failed");
  }

  return row;
}

function toSafeRuntimeError(error: unknown): Error {
  if (error instanceof AuthorizationError || error instanceof LocalApplicationRuntimeError) {
    return error;
  }

  if (hasPostgresCode(error, "42501")) {
    return new AuthorizationError();
  }

  return new LocalApplicationRuntimeError("database_operation_failed");
}

function hasPostgresCode(error: unknown, expectedCode: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === expectedCode
  );
}
