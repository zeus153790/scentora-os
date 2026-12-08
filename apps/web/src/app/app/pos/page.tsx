import { AppShell } from "@/components/app-shell/app-shell";
import { PosWorkspace } from "@/components/erp/pos-workspace";

export const dynamic = "force-dynamic";

export default function PointOfSalePage() {
  return (
    <AppShell eyebrow="Retail checkout" heading="Point of Sale">
      <PosWorkspace />
    </AppShell>
  );
}