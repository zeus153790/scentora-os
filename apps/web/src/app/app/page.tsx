import { AppShell } from "@/components/app-shell/app-shell";
import { ModuleWorkspace } from "@/components/erp/module-workspace";
import { getModulePage } from "@/lib/demo/operations-data";

export const dynamic = "force-dynamic";

export default function ProtectedApplicationPage() {
  return (
    <AppShell eyebrow="Executive overview" heading="Business dashboard">
      <ModuleWorkspace page={getModulePage("dashboard")} />
    </AppShell>
  );
}