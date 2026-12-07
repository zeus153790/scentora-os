import { describe, expect, it } from "vitest";

import {
  bootstrapInitialOwner,
  OwnerBootstrapError,
  type OwnerBootstrapRepository,
  type OwnerBootstrapTransaction,
} from "@/modules/access/application/owner-bootstrap";

describe("bootstrapInitialOwner", () => {
  it("creates one organization, one membership, one Owner role assignment, and an audit event", async () => {
    const transaction = transactionStub();

    await expect(
      bootstrapInitialOwner({
        bootstrap: repository(transaction),
        data: {
          organizationName: "Scentora by Zeus",
          organizationSlug: "scentora-by-zeus",
          ownerDisplayName: "Founder",
          ownerUserId: "00000000-0000-4000-8000-000000000001",
        },
        requestId: "00000000-0000-4000-8000-000000000010",
      }),
    ).resolves.toEqual({
      organizationId: "00000000-0000-4000-8000-000000000100",
      ownerUserId: "00000000-0000-4000-8000-000000000001",
    });

    expect(transaction.calls).toEqual([
      "hasOrganizations",
      "hasProfile",
      "insertOrganization",
      "insertProfile",
      "insertMembership",
      "insertOwnerRole",
      "insertUserRole",
      "insertAuditEvent",
    ]);
  });

  it("fails closed when an organization or Owner profile already exists", async () => {
    const existingOrganization = transactionStub({ hasOrganizations: true });

    await expect(
      bootstrapInitialOwner({
        bootstrap: repository(existingOrganization),
        data: validData,
        requestId: "00000000-0000-4000-8000-000000000010",
      }),
    ).rejects.toThrow(OwnerBootstrapError);

    const existingProfile = transactionStub({ hasProfile: true });
    await expect(
      bootstrapInitialOwner({
        bootstrap: repository(existingProfile),
        data: validData,
        requestId: "00000000-0000-4000-8000-000000000010",
      }),
    ).rejects.toThrow(OwnerBootstrapError);
  });
});

const validData = {
  organizationName: "Scentora by Zeus",
  organizationSlug: "scentora-by-zeus",
  ownerDisplayName: "Founder",
  ownerUserId: "00000000-0000-4000-8000-000000000001",
};

function repository(transaction: OwnerBootstrapTransaction): OwnerBootstrapRepository {
  return {
    async transaction<T>(
      operation: (activeTransaction: OwnerBootstrapTransaction) => Promise<T>,
    ): Promise<T> {
      return operation(transaction);
    },
  };
}

function transactionStub(input?: {
  hasOrganizations?: boolean;
  hasProfile?: boolean;
}): OwnerBootstrapTransaction & { calls: string[] } {
  const calls: string[] = [];

  return {
    calls,
    async hasOrganizations() {
      calls.push("hasOrganizations");
      return input?.hasOrganizations ?? false;
    },
    async hasProfile() {
      calls.push("hasProfile");
      return input?.hasProfile ?? false;
    },
    async insertAuditEvent() {
      calls.push("insertAuditEvent");
    },
    async insertMembership() {
      calls.push("insertMembership");
    },
    async insertOrganization() {
      calls.push("insertOrganization");
      return { id: "00000000-0000-4000-8000-000000000100" };
    },
    async insertOwnerRole() {
      calls.push("insertOwnerRole");
      return { id: "00000000-0000-4000-8000-000000000200" };
    },
    async insertProfile() {
      calls.push("insertProfile");
    },
    async insertUserRole() {
      calls.push("insertUserRole");
    },
  };
}
