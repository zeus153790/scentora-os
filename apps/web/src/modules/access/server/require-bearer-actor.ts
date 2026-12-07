import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getServerSupabaseEnvironment } from "@/lib/env/server";
import { AuthorizationError } from "@/modules/access/domain/authorization";

export interface AuthenticatedBearerActor {
  readonly userId: string;
}

/**
 * Extracts a bearer token without attempting to parse or trust its claims.
 * The caller verifies it against Supabase Auth below before it can influence
 * an actor or tenant context.
 */
export function requireBearerAccessToken(authorization: string | null): string {
  const match = authorization?.match(/^Bearer ([^\s]+)$/i);

  if (!match?.[1]) {
    throw new AuthorizationError("Authentication is required");
  }

  return match[1];
}

/**
 * Verifies an explicit Authorization bearer token server-side. This supports
 * the controlled S-15 runner without accepting a browser-provided user ID.
 */
export async function requireAuthenticatedBearerActor(
  authorization: string | null,
): Promise<AuthenticatedBearerActor> {
  const accessToken = requireBearerAccessToken(authorization);
  const environment = getServerSupabaseEnvironment();
  const supabase = createClient(
    environment.NEXT_PUBLIC_SUPABASE_URL,
    environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false } },
  );
  const { data, error } = await supabase.auth.getUser(accessToken);

  if (error || !data.user?.id) {
    throw new AuthorizationError("Authentication is required");
  }

  return Object.freeze({ userId: data.user.id });
}
