import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const accessTokenSchema = z.string().min(20);

export const verifiedIdentitySchema = z.object({
  userId: z.string().uuid(),
});

export type VerifiedIdentity = z.infer<typeof verifiedIdentitySchema>;

export interface AuthVerifier {
  verifyAccessToken(accessToken: string): Promise<VerifiedIdentity>;
}

const untrustedTenantRequestSchema = z.object({
  accessToken: accessTokenSchema,
  organizationId: z.string().uuid(),
});

/**
 * Normalizes untrusted request input at the Next.js server boundary. User IDs
 * supplied by a client are deliberately not part of this contract: the only
 * actor ID comes from the independently verified Auth token.
 */
export async function resolveServerTenantRequest(
  verifier: AuthVerifier,
  input: unknown,
): Promise<{ identity: VerifiedIdentity; organizationId: string }> {
  const request = untrustedTenantRequestSchema.parse(input);
  const identity = await verifier.verifyAccessToken(request.accessToken);
  return { identity: verifiedIdentitySchema.parse(identity), organizationId: request.organizationId };
}

/**
 * Server-only adapter. It verifies the access token with Supabase Auth before
 * the server chooses tenant context. The browser must never receive a database
 * URL or use this adapter as a substitute for server authorization.
 */
export class SupabaseAuthVerifier implements AuthVerifier {
  constructor(
    private readonly supabaseUrl: string,
    private readonly publishableKey: string,
  ) {}

  async verifyAccessToken(accessToken: string): Promise<VerifiedIdentity> {
    const token = accessTokenSchema.parse(accessToken);
    const client = createClient(this.supabaseUrl, this.publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error } = await client.auth.getUser(token);

    if (error || !data.user) {
      throw new Error("Supabase Auth did not verify the access token.");
    }

    return verifiedIdentitySchema.parse({ userId: data.user.id });
  }
}
