export type PermissionKey = string;
export type OverrideEffect = "ALLOW" | "DENY";

export interface RolePermissionAssignment {
  readonly isActive: boolean;
  readonly permissionKeys: readonly PermissionKey[];
  readonly revokedAt?: Date;
  readonly expiresAt?: Date;
}

export interface DirectPermissionOverride {
  readonly effect: OverrideEffect;
  readonly permissionKey: PermissionKey;
  readonly revokedAt?: Date;
  readonly expiresAt?: Date;
}

export interface PermissionResolutionInput {
  readonly accountIsActive: boolean;
  readonly roleAssignments: readonly RolePermissionAssignment[];
  readonly overrides: readonly DirectPermissionOverride[];
  readonly now: Date;
}

export class AuthorizationError extends Error {
  public constructor(message = "The requested action is not authorized") {
    super(message);
    this.name = "AuthorizationError";
  }
}

/**
 * Resolves the approved RBAC model: active role grants combine, then active
 * direct ALLOW/DENY overrides apply, with explicit DENY taking precedence.
 */
export function resolveEffectivePermissions(
  input: PermissionResolutionInput,
): ReadonlySet<PermissionKey> {
  if (!input.accountIsActive) {
    return new Set();
  }

  const granted = new Set<PermissionKey>();
  const allowed = new Set<PermissionKey>();
  const denied = new Set<PermissionKey>();

  for (const assignment of input.roleAssignments) {
    if (!isActive(assignment, input.now)) {
      continue;
    }

    for (const permissionKey of assignment.permissionKeys) {
      granted.add(permissionKey);
    }
  }

  for (const override of input.overrides) {
    if (!isActive(override, input.now)) {
      continue;
    }

    if (override.effect === "DENY") {
      denied.add(override.permissionKey);
    } else {
      allowed.add(override.permissionKey);
    }
  }

  for (const permissionKey of allowed) {
    granted.add(permissionKey);
  }

  for (const permissionKey of denied) {
    granted.delete(permissionKey);
  }

  return granted;
}

export function assertPermission(
  effectivePermissions: ReadonlySet<PermissionKey>,
  requiredPermission: PermissionKey,
): void {
  if (!effectivePermissions.has(requiredPermission)) {
    throw new AuthorizationError();
  }
}

function isActive(
  value:
    | Pick<RolePermissionAssignment, "isActive" | "expiresAt" | "revokedAt">
    | DirectPermissionOverride,
  now: Date,
): boolean {
  if ("isActive" in value && !value.isActive) {
    return false;
  }

  return value.revokedAt === undefined && (value.expiresAt === undefined || value.expiresAt > now);
}
