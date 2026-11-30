import { describe, expect, it } from "vitest";

import {
  assertPermission,
  AuthorizationError,
  resolveEffectivePermissions,
} from "@/modules/access/domain/authorization";

const now = new Date("2026-11-30T00:00:00.000Z");

describe("resolveEffectivePermissions", () => {
  it("combines active role grants", () => {
    const permissions = resolveEffectivePermissions({
      accountIsActive: true,
      now,
      overrides: [],
      roleAssignments: [
        { isActive: true, permissionKeys: ["sales.create"] },
        { isActive: true, permissionKeys: ["inventory.count"] },
      ],
    });

    expect(permissions).toEqual(new Set(["sales.create", "inventory.count"]));
  });

  it("gives active DENY precedence over roles and ALLOW overrides", () => {
    const permissions = resolveEffectivePermissions({
      accountIsActive: true,
      now,
      overrides: [
        { effect: "ALLOW", permissionKey: "refunds.create" },
        { effect: "DENY", permissionKey: "refunds.create" },
      ],
      roleAssignments: [{ isActive: true, permissionKeys: ["refunds.create"] }],
    });

    expect(permissions.has("refunds.create")).toBe(false);
  });

  it("does not let inactive, revoked, or expired assignments cancel another valid grant", () => {
    const permissions = resolveEffectivePermissions({
      accountIsActive: true,
      now,
      overrides: [],
      roleAssignments: [
        { isActive: false, permissionKeys: ["products.update"] },
        {
          expiresAt: new Date("2026-11-29T23:59:59.000Z"),
          isActive: true,
          permissionKeys: ["products.update"],
        },
        { isActive: true, permissionKeys: ["products.update"] },
      ],
    });

    expect(permissions.has("products.update")).toBe(true);
  });

  it("denies inactive accounts and missing permissions", () => {
    const permissions = resolveEffectivePermissions({
      accountIsActive: false,
      now,
      overrides: [{ effect: "ALLOW", permissionKey: "sales.create" }],
      roleAssignments: [{ isActive: true, permissionKeys: ["sales.create"] }],
    });

    expect(permissions.size).toBe(0);
    expect(() => assertPermission(permissions, "sales.create")).toThrow(AuthorizationError);
  });
});
