import { redirect } from "next/navigation";

import { CatalogueWorkspace } from "@/components/catalogue/catalogue-workspace";
import { AppShell } from "@/components/app-shell/app-shell";
import { EnvironmentValidationError } from "@/lib/env/schema";
import { AuthorizationError } from "@/modules/access/domain/authorization";
import { requireAuthenticatedActor } from "@/modules/access/server/require-actor";
import {
  LocalApplicationRuntimeError,
  readLocalApplicationBootstrapState,
  resolveLocalApplicationAccessContext,
} from "@/modules/access/infrastructure/database/local-application-runtime";
import { loadCatalogueWorkspace } from "@/modules/catalog/application/catalog-read-service";

export const dynamic = "force-dynamic";

interface CataloguePageProps {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function CataloguePage({ searchParams }: Readonly<CataloguePageProps>) {
  let view: CataloguePageView;

  try {
    const actor = await requireAuthenticatedActor();
    const state = await readLocalApplicationBootstrapState(actor.userId);

    if (!state.hasOrganization) {
      redirect("/setup");
    }

    const access = await resolveLocalApplicationAccessContext({ actorId: actor.userId });
    const data = await loadCatalogueWorkspace(access, toCatalogueQuery(await searchParams));

    view = { data, type: "workspace" };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      view = { type: "access-denied" };
    } else if (
      error instanceof LocalApplicationRuntimeError ||
      error instanceof EnvironmentValidationError
    ) {
      view = { type: "setup-required" };
    } else {
      throw error;
    }
  }

  return <CataloguePageContent view={view} />;
}

type CataloguePageView =
  | {
      readonly data: Awaited<ReturnType<typeof loadCatalogueWorkspace>>;
      readonly type: "workspace";
    }
  | { readonly type: "access-denied" }
  | { readonly type: "setup-required" };

function CataloguePageContent({ view }: Readonly<{ view: CataloguePageView }>) {
  if (view.type === "workspace") {
    return (
      <AppShell
        eyebrow="Catalogue"
        heading="Catalogue operations"
        navigation={<ApplicationNavigation />}
      >
        <CatalogueWorkspace data={view.data} />
      </AppShell>
    );
  }

  const accessDenied = view.type === "access-denied";

  return (
    <AppShell
      eyebrow="Catalogue"
      heading={accessDenied ? "Access restricted" : "Local setup required"}
      navigation={<ApplicationNavigation />}
    >
      <section className="initial-owner-setup">
        <span className="status-pill status-pill-warning">
          {accessDenied ? "Access denied" : "Not connected"}
        </span>
        <h2>
          {accessDenied
            ? "An active catalogue membership is required"
            : "The isolated local application database is not ready"}
        </h2>
        <p>
          {accessDenied
            ? "Your authenticated account is not an active member of this organization, or it has no catalogue permission. Ask an Owner to review access."
            : "This page will not fall back to demo data or an O-013 PoC database. Complete the documented local-only setup and sign in again."}
        </p>
      </section>
    </AppShell>
  );
}

function ApplicationNavigation() {
  return (
    <>
      <a href="/app">
        <span aria-hidden="true">◇</span>
        Dashboard
      </a>
      <a aria-current="page" href="/app/catalogue">
        <span aria-hidden="true">◈</span>
        Catalogue
      </a>
      <a aria-disabled="true" href="#inventory">
        <span aria-hidden="true">▤</span>
        Inventory (next)
      </a>
    </>
  );
}

function toCatalogueQuery(searchParams: Record<string, string | string[] | undefined>) {
  return {
    includeArchived: first(searchParams.includeArchived) === "1",
    page: numericValue(first(searchParams.page)),
    query: first(searchParams.q) ?? "",
    segment: first(searchParams.segment),
    variantType: first(searchParams.variantType),
    view: first(searchParams.view),
  };
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function numericValue(value: string | undefined): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;

  return Number(value);
}
