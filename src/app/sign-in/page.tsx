import { hasValidSupabaseEnvironment } from "@/lib/env/schema";

import { signIn } from "./actions";

interface SignInPageProperties {
  readonly searchParams: Promise<{ error?: string; next?: string }>;
}

export default async function SignInPage({ searchParams }: SignInPageProperties) {
  const parameters = await searchParams;
  const configured = hasValidSupabaseEnvironment(process.env);
  const next =
    parameters.next?.startsWith("/") && !parameters.next.startsWith("//")
      ? parameters.next
      : "/app";

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="sign-in-heading">
        <p className="eyebrow">Scentora OS</p>
        <h1 id="sign-in-heading">Sign in to the internal system</h1>
        <p>
          Staff access is invitation and Owner controlled. Public registration is not available.
        </p>

        {!configured ? (
          <p className="auth-notice" role="status">
            Authentication is not configured for this environment.
          </p>
        ) : null}
        {parameters.error ? (
          <p className="auth-error" role="alert">
            Sign-in could not be completed. Check your details and try again.
          </p>
        ) : null}

        <form action={signIn} className="auth-form">
          <input name="next" type="hidden" value={next} />
          <label>
            Email
            <input autoComplete="email" disabled={!configured} name="email" required type="email" />
          </label>
          <label>
            Password
            <input
              autoComplete="current-password"
              disabled={!configured}
              name="password"
              required
              type="password"
            />
          </label>
          <button disabled={!configured} type="submit">
            Sign in
          </button>
        </form>
      </section>
    </main>
  );
}
