import { describe, expect, it } from "vitest";

import {
  resolveAccessContext,
  type AccessContextRepository,
} from "@/modules/access/application/access-context";
import { AuthorizationError } from "@/modules/access/domain/authorization";
import { TenantContextError } from "@/modules/access/domain/tenant-context";

const now = new Date("2026-11-30T00:00:00.000Z");

describe("resolveAccessContext", () => {
  it("derives tenant and combined permissions from trusted records", async () => {
    const context = await resolveAccessContext({
      actorId: "user-a",
      now,
      repository: repository({
        memberships: [{ organizationId: "org-a", status: "active", userId: "user-a" }],
        overrides: [{ effect: "DENY", permissionKey: "inventory.adjust" }],
        roleAssignments: [
          { isActive: true, permissionKeys: ["inventory.count", "inventory.adjust"] },
          { isActive: true, permissionKeys: ["sales.create"] },
        ],
      }),
      requestedOrganizationId: "org-a",
    });

    expect(context.organizationId).toBe("org-a");
    expect(context.effectivePermissions).toEqual(new Set(["inventory.count", "sales.create"]));
  });

  it("rejects a guessed organization even when the actor has another membership", async () => {
    await expect(
      resolveAccessContext({
        actorId: "user-a",
        now,
        repository: repository({
          memberships: [{ organizationId: "org-a", status: "active", userId: "user-a" }],
        }),
        requestedOrganizationId: "org-b",
      }),
    ).rejects.toThrow(TenantContextError);
  });

  it("denies inactive profiles before resolving a tenant or permissions", async () => {
    await expect(
      resolveAccessContext({
        actorId: "user-a",
        now,
        repository: repository({
          isActive: false,
          memberships: [{ organizationId: "org-a", status: "active", userId: "user-a" }],
          roleAssignments: [{ isActive: true, permissionKeys: ["sales.create"] }],
        }),
        requestedOrganizationId: "org-a",
      }),
    ).rejects.toThrow(AuthorizationError);
  });
});

function repository(input: {
  readonly isActive?: boolean;
  readonly memberships?: Awaited<ReturnType<AccessContextRepository["listMemberships"]>>;
  readonly overrides?: Awaited<ReturnType<AccessContextRepository["listPermissionOverrides"]>>;
  readonly roleAssignments?: Awaited<
    ReturnType<AccessContextRepository["listRolePermissionAssignments"]>
  >;
}): AccessContextRepository {
  return {
    async getProfile() {
      return { isActive: input.isActive ?? true };
    },
    async listMemberships() {
      return input.memberships ?? [];
    },
    async listPermissionOverrides() {
      return input.overrides ?? [];
    },
    async listRolePermissionAssignments() {
      return input.roleAssignments ?? [];
    },
  };
}
