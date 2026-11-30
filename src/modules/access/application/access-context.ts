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

export interface AccessContextRepository {
  getProfile(userId: string): Promise<{ isActive: boolean } | null>;
  listMemberships(userId: string): Promise<readonly TrustedMembership[]>;
  listPermissionOverrides(input: {
    organizationId: string;
    userId: string;
  }): Promise<readonly DirectPermissionOverride[]>;
  listRolePermissionAssignments(input: {
    organizationId: string;
    userId: string;
  }): Promise<readonly RolePermissionAssignment[]>;
}

export interface AccessContext extends TenantContext {
  readonly effectivePermissions: ReadonlySet<PermissionKey>;
}

/**
 * Resolves authorization from a verified Auth subject and database records.
 * The selected organization is a selector only; an active membership remains
 * the authority. Callers must never accept an actor ID from browser input.
 */
export async function resolveAccessContext(input: {
  readonly actorId: string;
  readonly now: Date;
  readonly repository: AccessContextRepository;
  readonly requestedOrganizationId?: string;
}): Promise<AccessContext> {
  const profile = await input.repository.getProfile(input.actorId);

  if (!profile?.isActive) {
    throw new AuthorizationError("An active staff profile is required");
  }

  const tenantContext = resolveTenantContext({
    actorId: input.actorId,
    memberships: await input.repository.listMemberships(input.actorId),
    now: input.now,
    requestedOrganizationId: input.requestedOrganizationId,
  });
  const [roleAssignments, overrides] = await Promise.all([
    input.repository.listRolePermissionAssignments({
      organizationId: tenantContext.organizationId,
      userId: tenantContext.actorId,
    }),
    input.repository.listPermissionOverrides({
      organizationId: tenantContext.organizationId,
      userId: tenantContext.actorId,
    }),
  ]);

  return Object.freeze({
    ...tenantContext,
    effectivePermissions: resolveEffectivePermissions({
      accountIsActive: true,
      now: input.now,
      overrides,
      roleAssignments,
    }),
  });
}
