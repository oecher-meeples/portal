import { requireAdminPermission } from "@/lib/auth/session";
import { listTitlesNeedingCorrection } from "@/lib/ludothek/title-corrections";
import { TitleCorrectionsView } from "@/components/feature/admin-bestand/title-corrections-view";

export default async function KorrekturenPage() {
  await requireAdminPermission("games:manage");

  return <TitleCorrectionsView rows={await listTitlesNeedingCorrection()} />;
}
