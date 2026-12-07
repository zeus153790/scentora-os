import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell/app-shell";
import { InitialOwnerSetup } from "@/components/access/initial-owner-setup";
import { AuthorizationError } from "@/modules/access/domain/authorization";
import { requireAuthenticatedActor } from "@/modules/access/server/require-actor";
import {
  LocalApplicationRuntimeError,
  readLocalApplicationBootstrapState,
} from "@/modules/access/infrastructure/database/local-application-runtime";

export const dynamic = "force-dynamic";

export default async function InitialOwnerSetupPage() {
  try {
    const actor = await requireAuthenticatedActor();
    const state = await readLocalApplicationBootstrapState(actor.userId);

    if (state.hasOrganization) {
      redirect("/app/catalogue");
    }
  } catch (error) {
    if (error instanceof AuthorizationError) {
      redirect("/sign-in?next=/setup");
    }

    if (error instanceof LocalApplicationRuntimeError) {
      return (
        <AppShell eyebrow="Local application setup" heading="Database setup required">
          <section className="initial-owner-setup">
            <span className="status-pill status-pill-warning">Setup blocked</span>
            <h2>The isolated local database is not ready</h2>
            <p>Run the documented local application setup before initializing the first Owner.</p>
          </section>
        </AppShell>
      );
    }

    throw error;
  }

  return (
    <AppShell eyebrow="Local application setup" heading="Initial Owner setup">
      <InitialOwnerSetup />
    </AppShell>
  );
}
