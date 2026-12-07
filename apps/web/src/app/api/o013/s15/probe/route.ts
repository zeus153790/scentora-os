import { timingSafeEqual } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { isS15PreviewProbeEnabled, parseS15PreviewEnvironment } from "@/lib/env/s15-preview";
import { AuthorizationError } from "@/modules/access/domain/authorization";
import {
  executeS15PreviewProbe,
  getS15RuntimeSafetyCode,
  getS15PreviewRuntimePool,
  s15ProbeRequestSchema,
  type S15PreviewProbeResult,
} from "@/modules/access/infrastructure/database/s15-preview-runtime";
import { requireAuthenticatedBearerActor } from "@/modules/access/server/require-bearer-actor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type S15PreviewDiagnosticCode =
  | "cross_tenant_row_visible"
  | "direct_login_check_unavailable"
  | "direct_login_granted"
  | "named_prepared_statement_detected"
  | "prepared_statement_check_unavailable"
  | "rollback_cleanup_failed"
  | "runtime_connection_acquisition_timeout"
  | "runtime_connection_rejected"
  | "runtime_connection_terminated"
  | "runtime_connection_unavailable"
  | "runtime_idle_connection_terminated"
  | "transaction_commit_failed"
  | "transaction_context_initialization_failed"
  | "transaction_context_not_cleared"
  | "unclassified_runtime_failure";

const responseHeaders = {
  "Cache-Control": "no-store",
  Vary: "Authorization, x-o013-s15-secret",
};

const secretVerifiedResponseHeaders = {
  ...responseHeaders,
  // This header has no identity or database information. It is emitted only
  // after the caller presents the separate server-only probe secret, so an
  // S-15 operator can distinguish an Auth rejection from a secret mismatch
  // without weakening the unauthenticated route boundary.
  "x-o013-s15-probe-secret": "verified",
};

/**
 * A bounded, temporary O-013 verification endpoint. It is deliberately not a
 * data API: request input can select only a fixed synthetic probe scenario and
 * no input is allowed to supply an actor, organization, SQL, or table name.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!isS15PreviewProbeEnabled(process.env)) {
    return new NextResponse("Not found", { headers: responseHeaders, status: 404 });
  }

  try {
    const environment = parseS15PreviewEnvironment(process.env);
    if (
      !hasExpectedProbeSecret(request.headers.get("x-o013-s15-secret"), environment.probeSecret)
    ) {
      return new NextResponse("Unauthorized", { headers: responseHeaders, status: 401 });
    }

    const payload = s15ProbeRequestSchema.safeParse(await request.json());
    if (!payload.success) {
      return new NextResponse("Invalid probe request", { headers: responseHeaders, status: 400 });
    }

    const actor = await requireAuthenticatedBearerActor(request.headers.get("authorization"));
    const result = await executeS15PreviewProbe({
      actorId: actor.userId,
      config: environment,
      pool: getS15PreviewRuntimePool(process.env),
      request: payload.data,
    });

    return probeResponse(environment.deploymentId, result, result.outcome === "denied" ? 403 : 200);
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return new NextResponse("Unauthorized", {
        headers: secretVerifiedResponseHeaders,
        status: 401,
      });
    }

    logS15PreviewFailure(error);
    return new NextResponse("S-15 probe unavailable", { headers: responseHeaders, status: 503 });
  }
}

/**
 * Emits only allow-listed, non-sensitive diagnosis labels. In particular, do
 * not add arbitrary error names/messages here: driver errors may include
 * connection details, SQL, or other unsafe diagnostic material.
 */
export function logS15PreviewFailure(error: unknown): void {
  const safetyCode: S15PreviewDiagnosticCode =
    getS15RuntimeSafetyCode(error) ?? "unclassified_runtime_failure";
  console.error({ event: "o013_s15_probe_failed", safetyCode });
}

function probeResponse(
  deploymentId: string,
  result: S15PreviewProbeResult,
  status: 200 | 403,
): NextResponse {
  return NextResponse.json(
    {
      databaseProjectRef: result.databaseProjectRef,
      deploymentId,
      directRuntimeLoginDenied: result.directRuntimeLoginDenied,
      namedPreparedStatementCount: result.namedPreparedStatementCount,
      outcome: result.outcome,
      protocolVersion: 1,
      runtime: "nodejs",
      runtimePoolMax: result.runtimePoolMax,
      transactionContextAfter: result.transactionContextAfter,
      vercelEnvironment: "preview",
      visibleOrganizationIds: result.visibleOrganizationIds,
    },
    { headers: responseHeaders, status },
  );
}

function hasExpectedProbeSecret(provided: string | null, expected: string): boolean {
  if (!provided) {
    return false;
  }

  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);

  return (
    providedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(providedBuffer, expectedBuffer)
  );
}
