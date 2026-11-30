import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getServerSupabaseEnvironment } from "@/lib/env/server";

/** Creates a request-scoped SSR client; never cache this client across users. */
export async function createServerSupabaseClient() {
  const cookieStore = await cookies();
  const environment = getServerSupabaseEnvironment();

  return createServerClient(
    environment.NEXT_PUBLIC_SUPABASE_URL,
    environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, options, value } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Components cannot update response cookies. A future
            // authenticated route must use the Supabase SSR refresh proxy.
          }
        },
      },
    },
  );
}
