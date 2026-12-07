import "server-only";

import { AuthorizationError } from "@/modules/access/domain/authorization";
import { createServerSupabaseClient } from "@/modules/access/server/supabase-server";

export interface AuthenticatedActor {
  readonly userId: string;
}

/**
 * Verifies the caller's signed claims server-side. Database membership and
 * permission resolution are deliberately separate from the Auth session.
 */
export async function requireAuthenticatedActor(): Promise<AuthenticatedActor> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getClaims();
  const subject = data?.claims.sub;

  if (error || typeof subject !== "string" || subject.length === 0) {
    throw new AuthorizationError("Authentication is required");
  }

  return { userId: subject };
}
