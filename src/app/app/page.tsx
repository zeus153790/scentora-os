import { redirect } from "next/navigation";

import { AuthorizationError } from "@/modules/access/domain/authorization";
import { requireAuthenticatedActor } from "@/modules/access/server/require-actor";

export const dynamic = "force-dynamic";

export default async function ProtectedApplicationPage() {
  try {
    await requireAuthenticatedActor();
  } catch (error) {
    if (error instanceof AuthorizationError) {
      redirect("/sign-in");
    }

    throw error;
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <p className="eyebrow">Scentora OS</p>
        <h1>Secure access is not provisioned yet</h1>
        <p>
          The authenticated application requires an active organization membership and verified
          database runtime path. No business records are available until the O-013 verification and
          Owner bootstrap procedure are completed.
        </p>
      </section>
    </main>
  );
}
