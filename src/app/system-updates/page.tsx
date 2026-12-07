import { requireMember } from "@/lib/auth/session";
import { loadSystemUpdates } from "@/lib/system-updates/releases";
import { SystemUpdatesView } from "@/components/feature/system-updates/system-updates-view";

export const metadata = { title: "System-Updates" };

export default async function SystemUpdatesPage() {
  await requireMember();
  return <SystemUpdatesView updates={await loadSystemUpdates()} />;
}
