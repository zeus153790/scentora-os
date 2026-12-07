import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { fixtures } from "./constants.js";

const previewOutcomeSchema = z.enum(["ok", "denied", "rolled_back"]);
const previewProbeSchema = z.object({
  protocolVersion: z.literal(1),
  deploymentId: z.string().trim().min(1),
  vercelEnvironment: z.literal("preview"),
  runtime: z.literal("nodejs"),
  databaseProjectRef: z.string().trim().min(1),
  runtimePoolMax: z.literal(2),
  directRuntimeLoginDenied: z.literal(true),
  namedPreparedStatementCount: z.literal(0),
  transactionContextAfter: z.object({ claims: z.string().nullable(), organizationId: z.string().uuid().nullable() }),
  outcome: previewOutcomeSchema,
  visibleOrganizationIds: z.array(z.string().uuid()).default([]),
});

type PreviewProbe = z.infer<typeof previewProbeSchema>;
type PreviewScenario = "health" | "read" | "cross_tenant_read" | "cross_tenant_write" | "forced_failure";

export interface S15PreviewInputs {
  previewUrl: string;
  previewTestSecret: string;
  projectRef: string;
  userAToken: string;
  userBToken: string;
  inactiveUserToken: string;
  priorDeploymentId?: string;
}

export interface S15PreviewResult {
  deploymentId: string;
  requestCount: number;
}

export type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

export type VercelCurlRunner = (arguments_: readonly string[]) => Promise<string>;

const httpStatusMarker = "__SCENTORA_O013_HTTP_STATUS__";

/**
 * Builds a fetch adapter for Vercel-protected Preview deployments. The Vercel
 * CLI obtains a short-lived deployment-protection bypass from the authenticated
 * local account; this code never reads, writes, or logs that bypass token.
 *
 * This adapter is opt-in and test-only. It is intentionally not used by the
 * application runtime or by an ordinary S-15 test against an unprotected URL.
 */
export function createVercelCliProtectedFetch(
  runVercelCurl: VercelCurlRunner = runVercelCurlCommand,
): FetchLike {
  return async (input, init): Promise<Response> => {
    const target = new URL(input).toString();
    const headers = new Headers(init?.headers);
    const body = init?.body;
    if (body !== undefined && typeof body !== "string") {
      throw new Error("S-15 Vercel CLI adapter accepts only JSON string request bodies.");
    }

    const arguments_ = [
      "--yes",
      "vercel@58.7.0",
      "curl",
      target,
      "--",
      "--request",
      init?.method ?? "GET",
      "--silent",
      "--show-error",
      "--write-out",
      `\\n${httpStatusMarker}%{http_code}`,
    ];
    headers.forEach((value, name) => {
      arguments_.push("--header", `${name}: ${value}`);
    });
    if (body !== undefined) {
      arguments_.push("--data-raw", body);
    }

    return parseVercelCurlResponse(await runVercelCurl(arguments_));
  };
}

/**
 * Verifies a future preview-only probe route. The application route is not
 * implemented by this PoC: it must exist only after the secure runtime adapter
 * is approved, be guarded by a preview-only server variable, and implement the
 * exact response contract below. This runner never accepts a production URL.
 */
export async function runS15PreviewLifecycle(
  inputs: S15PreviewInputs,
  fetchLike: FetchLike = fetch,
): Promise<S15PreviewResult> {
  let requestCount = 0;

  const probe = async (
    accessToken: string,
    scenario: PreviewScenario,
    targetRecordId?: string,
  ): Promise<PreviewProbe> => {
    requestCount += 1;
    const response = await fetchLike(new URL("/api/o013/s15/probe", inputs.previewUrl), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "x-o013-s15-secret": inputs.previewTestSecret,
        "x-request-id": randomUUID(),
      },
      body: JSON.stringify({ scenario, targetRecordId }),
    });
    const expectsDenial = scenario === "cross_tenant_read" || scenario === "cross_tenant_write" || scenario === "read" && accessToken === inputs.inactiveUserToken;
    if (!response.ok && !(response.status === 403 && expectsDenial)) {
      throw new Error(`S-15 preview probe returned unexpected HTTP status ${response.status}.`);
    }

    const body: unknown = await response.json();
    const result = previewProbeSchema.safeParse(body);
    if (!result.success) {
      throw new Error("S-15 preview probe returned an invalid response contract.");
    }
    if (response.status === 403 && result.data.outcome !== "denied") {
      throw new Error("S-15 preview probe returned a forbidden response without a denied outcome.");
    }
    assertSharedPreviewGuards(result.data, inputs);
    return result.data;
  };

  // This route must reject a syntactically invalid bearer only after the
  // separate probe secret is verified. It must never reach a database probe.
  requestCount += 1;
  const invalidBearer = await fetchLike(new URL("/api/o013/s15/probe", inputs.previewUrl), {
    method: "POST",
    headers: {
      Authorization: "Bearer o013-invalid-bearer",
      "Content-Type": "application/json",
      "x-o013-s15-secret": inputs.previewTestSecret,
      "x-request-id": randomUUID(),
    },
    body: JSON.stringify({ scenario: "health" }),
  });
  if (invalidBearer.status !== 401 || (await invalidBearer.text()) !== "Unauthorized") {
    throw new Error("S-15 preview probe did not reject an invalid bearer token safely.");
  }

  const health = await probe(inputs.userAToken, "health");
  if (inputs.priorDeploymentId && health.deploymentId === inputs.priorDeploymentId) {
    throw new Error("S-15 redeploy probe reached the prior deployment instead of a replacement preview deployment.");
  }

  const concurrentReads = await Promise.all(
    Array.from({ length: 4 }, () => probe(inputs.userAToken, "read")).concat(
      Array.from({ length: 4 }, () => probe(inputs.userBToken, "read")),
    ),
  );
  for (const result of concurrentReads.slice(0, 4)) {
    assertOwnTenantRead(result, fixtures.organizationA);
  }
  for (const result of concurrentReads.slice(4)) {
    assertOwnTenantRead(result, fixtures.organizationB);
  }

  const [aReadsB, bReadsA, aWritesB, inactiveRead] = await Promise.all([
    probe(inputs.userAToken, "cross_tenant_read", fixtures.tenantRecordB),
    probe(inputs.userBToken, "cross_tenant_read", fixtures.tenantRecordA),
    probe(inputs.userAToken, "cross_tenant_write", fixtures.tenantRecordB),
    probe(inputs.inactiveUserToken, "read"),
  ]);
  assertDenied(aReadsB, "cross-tenant read");
  assertDenied(bReadsA, "cross-tenant read");
  assertDenied(aWritesB, "cross-tenant write");
  assertDenied(inactiveRead, "inactive membership");

  const [aFailure, bFailure] = await Promise.all([
    probe(inputs.userAToken, "forced_failure"),
    probe(inputs.userBToken, "forced_failure"),
  ]);
  assertRolledBack(aFailure);
  assertRolledBack(bFailure);

  const [aAfterFailure, bAfterFailure] = await Promise.all([
    probe(inputs.userAToken, "read"),
    probe(inputs.userBToken, "read"),
  ]);
  assertOwnTenantRead(aAfterFailure, fixtures.organizationA);
  assertOwnTenantRead(bAfterFailure, fixtures.organizationB);

  return { deploymentId: health.deploymentId, requestCount };
}

function assertSharedPreviewGuards(result: PreviewProbe, inputs: S15PreviewInputs): void {
  if (result.databaseProjectRef !== inputs.projectRef) {
    throw new Error("S-15 preview probe reported a database project different from the approved isolated PoC.");
  }
  if (
    result.directRuntimeLoginDenied !== true ||
    result.namedPreparedStatementCount !== 0 ||
    result.transactionContextAfter.claims !== null ||
    result.transactionContextAfter.organizationId !== null
  ) {
    throw new Error("S-15 preview probe reported an unsafe runtime login, prepared statement, or context-cleanup state.");
  }
}

function assertOwnTenantRead(result: PreviewProbe, organizationId: string): void {
  if (
    result.outcome !== "ok" ||
    result.visibleOrganizationIds.length === 0 ||
    result.visibleOrganizationIds.some((visibleOrganizationId) => visibleOrganizationId !== organizationId)
  ) {
    throw new Error("S-15 preview probe did not preserve own-tenant read isolation.");
  }
}

function assertDenied(result: PreviewProbe, assertion: string): void {
  if (result.outcome !== "denied" || result.visibleOrganizationIds.length !== 0) {
    throw new Error(`S-15 preview probe did not deny ${assertion}.`);
  }
}

function assertRolledBack(result: PreviewProbe): void {
  if (result.outcome !== "rolled_back" || result.visibleOrganizationIds.length !== 0) {
    throw new Error("S-15 preview probe did not confirm rollback cleanup.");
  }
}

function parseVercelCurlResponse(output: string): Response {
  const markerIndex = output.lastIndexOf(httpStatusMarker);
  if (markerIndex === -1) {
    throw new Error("Vercel CLI adapter did not return an HTTP status marker.");
  }

  const statusText = output.slice(markerIndex + httpStatusMarker.length).trim();
  const status = Number(statusText);
  if (!Number.isInteger(status) || status < 100 || status > 599) {
    throw new Error("Vercel CLI adapter returned an invalid HTTP status marker.");
  }

  // Vercel CLI writes its own progress messages to stderr. Keep the response
  // body itself on stdout, and trim only the separator newline that curl emits.
  return new Response(output.slice(0, markerIndex).trim(), {
    headers: { "Content-Type": "application/json" },
    status,
  });
}

async function runVercelCurlCommand(arguments_: readonly string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn("npx", arguments_, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.once("error", () => {
      reject(new Error("Could not start the Vercel CLI for protected S-15 Preview testing."));
    });
    child.once("close", (code) => {
      if (code !== 0) {
        reject(new Error(`Vercel CLI protected S-15 request failed (exit code ${code ?? "unknown"}).`));
        return;
      }
      resolve(stdout);
    });
  });
}
