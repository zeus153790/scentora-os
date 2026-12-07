export type MembershipStatus = "active" | "inactive" | "revoked";

export interface TrustedMembership {
  readonly organizationId: string;
  readonly status: MembershipStatus;
  readonly userId: string;
  readonly expiresAt?: Date;
  readonly revokedAt?: Date;
}

export interface TenantContext {
  readonly actorId: string;
  readonly organizationId: string;
}

export class TenantContextError extends Error {
  public constructor(message = "An active organization membership is required") {
    super(message);
    this.name = "TenantContextError";
  }
}

/**
 * The requested organization is only a selector. The active membership record
 * is the authority; absent, inactive, revoked, or expired membership denies.
 */
export function resolveTenantContext(input: {
  readonly actorId: string;
  readonly memberships: readonly TrustedMembership[];
  readonly now: Date;
  readonly requestedOrganizationId?: string;
}): TenantContext {
  if (!input.requestedOrganizationId) {
    throw new TenantContextError("An explicit organization selection is required");
  }

  const membership = input.memberships.find(
    (candidate) =>
      candidate.userId === input.actorId &&
      candidate.organizationId === input.requestedOrganizationId,
  );

  if (!membership || !isMembershipActive(membership, input.now)) {
    throw new TenantContextError();
  }

  return Object.freeze({
    actorId: input.actorId,
    organizationId: membership.organizationId,
  });
}

export function assertLastOwnerIsPreserved(input: {
  readonly activeOwnerUserIds: ReadonlySet<string>;
  readonly targetUserId: string;
}): void {
  if (input.activeOwnerUserIds.has(input.targetUserId) && input.activeOwnerUserIds.size === 1) {
    throw new TenantContextError("The last active Owner cannot be removed");
  }
}

function isMembershipActive(membership: TrustedMembership, now: Date): boolean {
  return (
    membership.status === "active" &&
    membership.revokedAt === undefined &&
    (membership.expiresAt === undefined || membership.expiresAt > now)
  );
}
