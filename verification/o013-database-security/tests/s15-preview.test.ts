import { describe, expect, it } from "vitest";
import { fixtures } from "../src/constants.js";
import {
  createVercelCliProtectedFetch,
  runS15PreviewLifecycle,
  type FetchLike,
} from "../src/s15-preview.js";

const inputs = {
  previewUrl: "https://o013-preview.vercel.app",
  previewTestSecret: "s".repeat(20),
  projectRef: "isolatedpocref",
  userAToken: "a".repeat(20),
  userBToken: "b".repeat(20),
  inactiveUserToken: "c".repeat(20),
};

describe("S-15 preview lifecycle runner", () => {
  it("accepts isolated concurrent, failure-cleanup, and redeploy evidence", async () => {
    const fetchLike = successfulPreviewFetch("replacement-preview");

    await expect(
      runS15PreviewLifecycle({ ...inputs, priorDeploymentId: "prior-preview" }, fetchLike),
    ).resolves.toEqual({ deploymentId: "replacement-preview", requestCount: 18 });
  });

  it("rejects evidence of a different database project", async () => {
    const fetchLike = successfulPreviewFetch("replacement-preview", { databaseProjectRef: "wrong-project-ref" });

    await expect(runS15PreviewLifecycle(inputs, fetchLike)).rejects.toThrow(/different from the approved isolated PoC/i);
  });

  it("rejects any tenant-context leak after a forced failure", async () => {
    const fetchLike = successfulPreviewFetch("replacement-preview", {
      forcedFailureContext: { claims: null, organizationId: fixtures.organizationA },
    });

    await expect(runS15PreviewLifecycle(inputs, fetchLike)).rejects.toThrow(/context-cleanup/i);
  });

  it("accepts explicit 403 denial evidence for inactive and cross-tenant probes", async () => {
    const fetchLike = successfulPreviewFetch("replacement-preview", { deniedStatus: 403 });

    await expect(runS15PreviewLifecycle(inputs, fetchLike)).resolves.toMatchObject({
      deploymentId: "replacement-preview",
      requestCount: 18,
    });
  });

  it("rejects a lifecycle run when an invalid bearer is accepted", async () => {
    const fetchLike = successfulPreviewFetch("replacement-preview", { invalidBearerStatus: 200 });

    await expect(runS15PreviewLifecycle(inputs, fetchLike)).rejects.toThrow(/invalid bearer token/i);
  });

  it("uses Vercel CLI protection bypass without handling the bypass token", async () => {
    let receivedArguments: readonly string[] | undefined;
    const protectedFetch = createVercelCliProtectedFetch(async (arguments_) => {
      receivedArguments = arguments_;
      return `${JSON.stringify({ ok: true })}\n__SCENTORA_O013_HTTP_STATUS__200`;
    });

    const response = await protectedFetch("https://o013-preview.vercel.app/api/o013/s15/probe", {
      body: JSON.stringify({ scenario: "health" }),
      headers: {
        Authorization: `Bearer ${inputs.userAToken}`,
        "Content-Type": "application/json",
        "x-o013-s15-secret": inputs.previewTestSecret,
      },
      method: "POST",
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
    expect(receivedArguments).toContain("curl");
    expect(receivedArguments).toContain("--data-raw");
    expect(receivedArguments).toContain("--write-out");
  });
});

function successfulPreviewFetch(
  deploymentId: string,
  overrides: {
    databaseProjectRef?: string;
    deniedStatus?: number;
    forcedFailureContext?: { claims: string | null; organizationId: string | null };
    invalidBearerStatus?: number;
  } = {},
): FetchLike {
  return async (_input, init) => {
    const body = JSON.parse(String(init?.body)) as { scenario: string; targetRecordId?: string };
    const token = String(init?.headers && new Headers(init.headers).get("Authorization"));
    const isA = token.endsWith(inputs.userAToken);
    const isB = token.endsWith(inputs.userBToken);
    const isInactive = token.endsWith(inputs.inactiveUserToken);
    if (!isA && !isB && !isInactive) {
      return new Response("Unauthorized", { status: overrides.invalidBearerStatus ?? 401 });
    }
    const base = {
      protocolVersion: 1,
      deploymentId,
      vercelEnvironment: "preview",
      runtime: "nodejs",
      databaseProjectRef: overrides.databaseProjectRef ?? inputs.projectRef,
      runtimePoolMax: 2,
      directRuntimeLoginDenied: true,
      namedPreparedStatementCount: 0,
      transactionContextAfter: { claims: null, organizationId: null },
    };

    if (body.scenario === "health") return response({ ...base, outcome: "ok", visibleOrganizationIds: [fixtures.organizationA] });
    if (body.scenario === "forced_failure") {
      return response({
        ...base,
        transactionContextAfter: overrides.forcedFailureContext ?? base.transactionContextAfter,
        outcome: "rolled_back",
        visibleOrganizationIds: [],
      });
    }
    if (body.scenario === "cross_tenant_read" || body.scenario === "cross_tenant_write" || isInactive) {
      return response(
        { ...base, outcome: "denied", visibleOrganizationIds: [] },
        overrides.deniedStatus ?? 200,
      );
    }
    return response({
      ...base,
      outcome: "ok",
      visibleOrganizationIds: [isA ? fixtures.organizationA : fixtures.organizationB],
    });
  };
}

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
