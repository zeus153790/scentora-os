import { AppShell } from "@/components/app-shell/app-shell";
import { FoundationStatus } from "@/components/foundation/foundation-status";

export default function HomePage() {
  return (
    <AppShell>
      <FoundationStatus />
    </AppShell>
  );
}
