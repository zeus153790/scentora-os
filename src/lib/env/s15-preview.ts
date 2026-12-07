import { z } from "zod";

import { EnvironmentValidationError, parseSupabaseEnvironment } from "@/lib/env/schema";

/**
 * This is the one approved remote target for the narrowly scoped O-013 S-15
 * probe. A project ref is not a credential; pinning it prevents a Preview
 * environment from accidentally using development or production database
 * credentials during the verification.
 */
export const o013PocProjectRef = "ealodyrihetjeolwfwgz";

const s15PreviewEnvironmentSchema = z.object({
  O013_S15_ENABLED: z.literal("true"),
  O013_S15_PROBE_SECRET: z.string().min(20),
  O013_S15_RUNTIME_DATABASE_CA_CERTIFICATE: z.string().min(1),
  O013_S15_RUNTIME_DATABASE_URL: z.string().url(),
  O013_S15_RUNTIME_PROJECT_REF: z.literal(o013PocProjectRef),
  VERCEL_DEPLOYMENT_ID: z.string().trim().min(1),
  VERCEL_ENV: z.literal("preview"),
});

export interface S15PreviewEnvironment {
  readonly deploymentId: string;
  readonly probeSecret: string;
  readonly projectRef: typeof o013PocProjectRef;
  readonly runtimeDatabaseCaCertificate: string;
  readonly runtimeDatabaseUrl: string;
}

/**
 * The route must be absent outside a Vercel Preview deployment. This small
 * predicate intentionally does not parse secrets, so production never needs
 * to carry any S-15 configuration merely because the route is bundled.
 */
export function isS15PreviewProbeEnabled(
  environment: Record<string, string | undefined> = process.env,
): boolean {
  return environment.VERCEL_ENV === "preview" && environment.O013_S15_ENABLED === "true";
}

/**
 * Parses the isolated-preview-only configuration without ever including
 * connection values in an error. The application DATABASE_URL is deliberately
 * not read: this endpoint must not turn into the general runtime adapter.
 */
export function parseS15PreviewEnvironment(
  environment: Record<string, string | undefined> = process.env,
): S15PreviewEnvironment {
  const parsed = s15PreviewEnvironmentSchema.safeParse(environment);

  if (!parsed.success) {
    throw new EnvironmentValidationError("S-15 preview", parsed.error.issues);
  }

  const supabase = parseSupabaseEnvironment(environment);
  const supabaseUrl = new URL(supabase.NEXT_PUBLIC_SUPABASE_URL);
  if (
    supabaseUrl.protocol !== "https:" ||
    supabaseUrl.hostname !== `${o013PocProjectRef}.supabase.co` ||
    supabaseUrl.pathname !== "/" ||
    supabaseUrl.search ||
    supabaseUrl.hash
  ) {
    throw new Error("S-15 Preview must use the approved isolated Supabase Auth project.");
  }

  const runtimeUrl = new URL(parsed.data.O013_S15_RUNTIME_DATABASE_URL);
  if (
    (runtimeUrl.protocol !== "postgres:" && runtimeUrl.protocol !== "postgresql:") ||
    !runtimeUrl.hostname.endsWith(".pooler.supabase.com") ||
    runtimeUrl.port !== "6543" ||
    runtimeUrl.username !== `scentora_o013_app.${o013PocProjectRef}` ||
    runtimeUrl.pathname !== "/postgres"
  ) {
    throw new Error(
      "S-15 Preview must use the restricted isolated Transaction-pooler runtime login.",
    );
  }

  const certificate = parsed.data.O013_S15_RUNTIME_DATABASE_CA_CERTIFICATE.replaceAll("\\n", "\n");
  if (
    !certificate.includes("-----BEGIN CERTIFICATE-----") ||
    !certificate.includes("-----END CERTIFICATE-----")
  ) {
    throw new Error("S-15 Preview requires a valid server-only database CA certificate.");
  }

  return Object.freeze({
    deploymentId: parsed.data.VERCEL_DEPLOYMENT_ID,
    probeSecret: parsed.data.O013_S15_PROBE_SECRET,
    projectRef: parsed.data.O013_S15_RUNTIME_PROJECT_REF,
    runtimeDatabaseCaCertificate: certificate,
    runtimeDatabaseUrl: parsed.data.O013_S15_RUNTIME_DATABASE_URL,
  });
}
