import { describe, expect, it } from "vitest";

import {
  assertLastOwnerIsPreserved,
  resolveTenantContext,
  TenantContextError,
} from "@/modules/access/domain/tenant-context";

const now = new Date("2026-11-30T00:00:00.000Z");

describe("resolveTenantContext", () => {
  it("accepts only a selected active membership belonging to the authenticated actor", () => {
    expect(
      resolveTenantContext({
        actorId: "user-a",
        memberships: [
          { organizationId: "org-a", status: "active", userId: "user-a" },
          { organizationId: "org-b", status: "active", userId: "user-b" },
        ],
        now,
        requestedOrganizationId: "org-a",
      }),
    ).toEqual({ actorId: "user-a", organizationId: "org-a" });
  });

  it("denies a missing selector, a guessed organization, and expired membership", () => {
    const memberships = [
      {
        expiresAt: new Date("2026-11-29T23:59:59.000Z"),
        organizationId: "org-a",
        status: "active" as const,
        userId: "user-a",
      },
    ];

    expect(() => resolveTenantContext({ actorId: "user-a", memberships, now })).toThrow(
      TenantContextError,
    );
    expect(() =>
      resolveTenantContext({
        actorId: "user-a",
        memberships,
        now,
        requestedOrganizationId: "org-b",
      }),
    ).toThrow(TenantContextError);
    expect(() =>
      resolveTenantContext({
        actorId: "user-a",
        memberships,
        now,
        requestedOrganizationId: "org-a",
      }),
    ).toThrow(TenantContextError);
  });

  it("denies a revoked membership even if its status remains active", () => {
    expect(() =>
      resolveTenantContext({
        actorId: "user-a",
        memberships: [
          {
            organizationId: "org-a",
            revokedAt: new Date("2026-11-01T00:00:00.000Z"),
            status: "active",
            userId: "user-a",
          },
        ],
        now,
        requestedOrganizationId: "org-a",
      }),
    ).toThrow(TenantContextError);
  });

  it("protects the final active Owner from removal", () => {
    expect(() =>
      assertLastOwnerIsPreserved({
        activeOwnerUserIds: new Set(["owner-a"]),
        targetUserId: "owner-a",
      }),
    ).toThrow(TenantContextError);

    expect(() =>
      assertLastOwnerIsPreserved({
        activeOwnerUserIds: new Set(["owner-a", "owner-b"]),
        targetUserId: "owner-a",
      }),
    ).not.toThrow();
  });
});
