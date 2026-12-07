import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { hasValidSupabaseEnvironment, parseSupabaseEnvironment } from "@/lib/env/schema";

/**
 * Next.js 16 request proxy for protected routes. It refreshes cookie-backed
 * sessions before rendering and rejects unauthenticated application requests.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  if (!hasValidSupabaseEnvironment(process.env)) {
    return new NextResponse("Authentication is not configured", {
      headers: { "Cache-Control": "no-store" },
      status: 503,
    });
  }

  const environment = parseSupabaseEnvironment(process.env);
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    environment.NEXT_PUBLIC_SUPABASE_URL,
    environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headersToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }

          response = NextResponse.next({ request });
          for (const { name, options, value } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [name, value] of Object.entries(headersToSet)) {
            response.headers.set(name, value);
          }
        },
      },
    },
  );
  const { error } = await supabase.auth.getClaims();

  if (!error) {
    return response;
  }

  const redirectUrl = request.nextUrl.clone();
  redirectUrl.pathname = "/sign-in";
  redirectUrl.searchParams.set("next", request.nextUrl.pathname);
  const redirectResponse = NextResponse.redirect(redirectUrl);

  copyAuthResponse(response, redirectResponse);
  return redirectResponse;
}

export const config = {
  matcher: ["/app/:path*", "/auth/callback", "/setup"],
};

function copyAuthResponse(source: NextResponse, destination: NextResponse): void {
  for (const cookie of source.cookies.getAll()) {
    destination.cookies.set(cookie);
  }
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = source.headers.get(header);

    if (value) {
      destination.headers.set(header, value);
    }
  }
}
