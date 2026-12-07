import { z } from "zod";

const ownerBootstrapInputSchema = z.object({
  organizationName: z.string().trim().min(1).max(160),
  organizationSlug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(64),
  ownerDisplayName: z.string().trim().min(1).max(160),
  ownerUserId: z.string().uuid(),
});

export type OwnerBootstrapInput = z.infer<typeof ownerBootstrapInputSchema>;

export interface OwnerBootstrapRepository {
  transaction<T>(operation: (repository: OwnerBootstrapTransaction) => Promise<T>): Promise<T>;
}

export interface OwnerBootstrapTransaction {
  hasOrganizations(): Promise<boolean>;
  hasProfile(userId: string): Promise<boolean>;
  insertAuditEvent(input: {
    actionKey: "access.owner_bootstrapped";
    actorUserId: string;
    entityType: "organization";
    organizationId: string;
    outcome: "allowed";
    requestId: string;
  }): Promise<void>;
  insertMembership(input: { organizationId: string; userId: string }): Promise<void>;
  insertOrganization(input: { name: string; slug: string }): Promise<{ id: string }>;
  insertOwnerRole(input: { organizationId: string }): Promise<{ id: string }>;
  insertProfile(input: { displayName: string; userId: string }): Promise<void>;
  insertUserRole(input: { organizationId: string; roleId: string; userId: string }): Promise<void>;
}

export class OwnerBootstrapError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "OwnerBootstrapError";
  }
}

/**
 * A server-only, transaction-only bootstrap command. It is deliberately not
 * exposed as an HTTP route or public signup flow. Its database adapter may be
 * connected only after O-013 has an approved, verified runtime path.
 */
export async function bootstrapInitialOwner(input: {
  readonly bootstrap: OwnerBootstrapRepository;
  readonly data: unknown;
  readonly requestId: string;
}): Promise<{ organizationId: string; ownerUserId: string }> {
  const data = ownerBootstrapInputSchema.parse(input.data);

  return input.bootstrap.transaction(async (transaction) => {
    if (await transaction.hasOrganizations()) {
      throw new OwnerBootstrapError(
        "Initial Owner bootstrap is allowed only before any organization exists",
      );
    }

    if (await transaction.hasProfile(data.ownerUserId)) {
      throw new OwnerBootstrapError("The initial Owner profile already exists");
    }

    const organization = await transaction.insertOrganization({
      name: data.organizationName,
      slug: data.organizationSlug,
    });
    await transaction.insertProfile({
      displayName: data.ownerDisplayName,
      userId: data.ownerUserId,
    });
    await transaction.insertMembership({
      organizationId: organization.id,
      userId: data.ownerUserId,
    });
    const ownerRole = await transaction.insertOwnerRole({ organizationId: organization.id });
    await transaction.insertUserRole({
      organizationId: organization.id,
      roleId: ownerRole.id,
      userId: data.ownerUserId,
    });
    await transaction.insertAuditEvent({
      actionKey: "access.owner_bootstrapped",
      actorUserId: data.ownerUserId,
      entityType: "organization",
      organizationId: organization.id,
      outcome: "allowed",
      requestId: input.requestId,
    });

    return { organizationId: organization.id, ownerUserId: data.ownerUserId };
  });
}
