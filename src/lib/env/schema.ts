import { z } from "zod";

const supabaseEnvironmentSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

const databaseEnvironmentSchema = z.object({
  DATABASE_URL: z
    .string()
    .url()
    .refine(
      (value) => {
        const protocol = new URL(value).protocol;

        return protocol === "postgres:" || protocol === "postgresql:";
      },
      { message: "DATABASE_URL must use the postgres or postgresql protocol" },
    ),
});

export const applicationEnvironmentSchema =
  supabaseEnvironmentSchema.merge(databaseEnvironmentSchema);

export type SupabaseEnvironment = z.infer<typeof supabaseEnvironmentSchema>;
export type DatabaseEnvironment = z.infer<typeof databaseEnvironmentSchema>;
export type ApplicationEnvironment = z.infer<typeof applicationEnvironmentSchema>;

export class EnvironmentValidationError extends Error {
  public constructor(scope: string, issues: z.core.$ZodIssue[]) {
    super(`Invalid ${scope} environment configuration: ${issues.map(formatIssue).join(", ")}`);
    this.name = "EnvironmentValidationError";
  }
}

export function parseSupabaseEnvironment(
  environment: Record<string, string | undefined>,
): SupabaseEnvironment {
  return parseEnvironment(supabaseEnvironmentSchema, "Supabase", environment);
}

export function hasValidSupabaseEnvironment(
  environment: Record<string, string | undefined>,
): boolean {
  return supabaseEnvironmentSchema.safeParse(environment).success;
}

export function parseDatabaseEnvironment(
  environment: Record<string, string | undefined>,
): DatabaseEnvironment {
  return parseEnvironment(databaseEnvironmentSchema, "database", environment);
}

export function parseApplicationEnvironment(
  environment: Record<string, string | undefined>,
): ApplicationEnvironment {
  return parseEnvironment(applicationEnvironmentSchema, "application", environment);
}

function parseEnvironment<T extends z.ZodType>(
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

function formatIssue(issue: z.core.$ZodIssue): string {
  return issue.path.length > 0 ? issue.path.join(".") : "unknown value";
}
