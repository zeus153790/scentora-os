import { notFound } from "next/navigation";

import { AppShell } from "@/components/app-shell/app-shell";
import { ModuleWorkspace } from "@/components/erp/module-workspace";
import { getModulePage, isModuleKey } from "@/lib/demo/operations-data";

export const dynamic = "force-dynamic";

interface ModulePageProps {
  readonly params: Promise<{
    readonly module: string;
  }>;
}

export default async function GenericModulePage({ params }: Readonly<ModulePageProps>) {
  const { module } = await params;

  if (!isModuleKey(module) || module === "dashboard") {
    notFound();
  }

  const page = getModulePage(module);

  return (
    <AppShell eyebrow={page.eyebrow} heading={page.title}>
      <ModuleWorkspace page={page} />
    </AppShell>
  );
}