import "server-only";

import { z } from "zod";

import { EnvironmentValidationError } from "@/lib/env/schema";

const localApplicationDatabaseUrlSchema = z
  .string()
  .url()
  .superRefine((value, context) => {
    const url = new URL(value);

    if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
      context.addIssue({
        code: "custom",
        message: "DATABASE_URL must use the postgres or postgresql protocol",
      });
    }

    if (url.hostname !== "127.0.0.1" && url.hostname !== "[::1]") {
      context.addIssue({
        code: "custom",
        message: "DATABASE_URL must target the isolated local application database",
      });
    }

    if (url.pathname !== "/scentora_app_local") {
      context.addIssue({
        code: "custom",
        message: "DATABASE_URL must target the scentora_app_local database",
      });
    }

    if (url.username !== "scentora_app_login") {
      context.addIssue({
        code: "custom",
        message: "DATABASE_URL must use the restricted scentora_app_login role",
      });
    }
  });

const localRuntimeEnvironmentSchema = z.object({
  DATABASE_URL: localApplicationDatabaseUrlSchema,
  SCENTORA_LOCAL_APP_MODE: z.literal("true"),
});

const localBootstrapEnvironmentSchema = localRuntimeEnvironmentSchema.extend({
  SCENTORA_OWNER_BOOTSTRAP_TOKEN: z.string().min(32),
});

const developmentProjectRef = "gmgvcugigtvvbtjserzq";
const developmentRuntimeDatabaseUrlSchema = z
  .string()
  .url()
  .superRefine((value, context) => {
    const url = new URL(value);

    if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
      context.addIssue({
        code: "custom",
        message: "DATABASE_URL must use the postgres or postgresql protocol",
      });
    }

    if (!url.hostname.endsWith(".pooler.supabase.com") || url.port !== "6543") {
      context.addIssue({
        code: "custom",
        message: "DATABASE_URL must use the Supabase Transaction pooler on port 6543",
      });
    }

    if (url.username !== `scentora_app_login.${developmentProjectRef}`) {
      context.addIssue({
        code: "custom",
        message: "DATABASE_URL must use the restricted development runtime login",
      });
    }

    if (url.pathname !== "/postgres") {
      context.addIssue({
        code: "custom",
        message: "DATABASE_URL must target the approved development PostgreSQL database",
      });
    }
  });

const developmentRuntimeEnvironmentSchema = z.object({
  DATABASE_CA_CERTIFICATE: z.string().min(20).refine(isCertificateBase64, {
    message: "DATABASE_CA_CERTIFICATE must contain a valid base64 PEM certificate",
  }),
  DATABASE_URL: developmentRuntimeDatabaseUrlSchema,
  NEXT_PUBLIC_SUPABASE_URL: z.literal(`https://${developmentProjectRef}.supabase.co`),
  SCENTORA_DEVELOPMENT_APP_MODE: z.literal("true"),
});

const developmentBootstrapEnvironmentSchema = developmentRuntimeEnvironmentSchema.extend({
  SCENTORA_OWNER_BOOTSTRAP_TOKEN: z.string().min(32),
});

export type LocalRuntimeEnvironment = z.infer<typeof localRuntimeEnvironmentSchema>;
export type LocalBootstrapEnvironment = z.infer<typeof localBootstrapEnvironmentSchema>;
export type DevelopmentRuntimeEnvironment = z.infer<typeof developmentRuntimeEnvironmentSchema>;
export type ApplicationRuntimeEnvironment =
  | (LocalRuntimeEnvironment & { readonly kind: "local" })
  | (DevelopmentRuntimeEnvironment & { readonly kind: "development" });
export type ApplicationBootstrapEnvironment =
  | (LocalBootstrapEnvironment & { readonly kind: "local" })
  | (z.infer<typeof developmentBootstrapEnvironmentSchema> & { readonly kind: "development" });

export function parseLocalRuntimeEnvironment(
  environment: Record<string, string | undefined>,
): LocalRuntimeEnvironment {
  return parseLocalEnvironment(
    localRuntimeEnvironmentSchema,
    "local application runtime",
    environment,
  );
}

export function parseLocalBootstrapEnvironment(
  environment: Record<string, string | undefined>,
): LocalBootstrapEnvironment {
  return parseLocalEnvironment(
    localBootstrapEnvironmentSchema,
    "local application bootstrap",
    environment,
  );
}

export function parseApplicationRuntimeEnvironment(
  environment: Record<string, string | undefined>,
): ApplicationRuntimeEnvironment {
  if (environment.SCENTORA_LOCAL_APP_MODE === "true") {
    return { ...parseLocalRuntimeEnvironment(environment), kind: "local" };
  }

  return {
    ...parseLocalEnvironment(
      developmentRuntimeEnvironmentSchema,
      "development application runtime",
      environment,
    ),
    kind: "development",
  };
}

export function parseApplicationBootstrapEnvironment(
  environment: Record<string, string | undefined>,
): ApplicationBootstrapEnvironment {
  if (environment.SCENTORA_LOCAL_APP_MODE === "true") {
    return { ...parseLocalBootstrapEnvironment(environment), kind: "local" };
  }

  return {
    ...parseLocalEnvironment(
      developmentBootstrapEnvironmentSchema,
      "development application bootstrap",
      environment,
    ),
    kind: "development",
  };
}

function parseLocalEnvironment<T extends z.ZodType>(
  schema: T,
  scope: string,
  environment: Record<string, string | undefined>,
): z.infer<T> {
  const result = schema.safeParse(environment);

  if (!result.success) {
    throw new EnvironmentValidationError(scope, result.error.issues);
  }

  return result.data;
}

function isCertificateBase64(value: string): boolean {
  try {
    return Buffer.from(value, "base64").toString("utf8").includes("BEGIN CERTIFICATE");
  } catch {
    return false;
  }
}
