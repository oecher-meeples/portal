import { requireAdminPermission } from "@/lib/auth/session";
import { listAssignableMembers } from "@/lib/ludothek/anonymous-loans";
import { getActiveHoldingsByMeeple } from "@/lib/ludothek/holdings-by-meeple";
import { BorrowedGamesByMeepleView } from "@/components/feature/admin-bestand/borrowed-games-by-meeple-view";
import { PageTitle } from "@/components/ui/page-title";

export default async function AusleihenPage() {
  await requireAdminPermission("games:manage");

  const [meeples, assignableMembers] = await Promise.all([
    getActiveHoldingsByMeeple(),
    listAssignableMembers(),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <PageTitle size="sm">Ausleihen nach Mitglied</PageTitle>
      <p className="text-muted-foreground text-sm">
        Spiele beim Sammelkonto stehen je Notiz zusammen und lassen sich dort
        dem richtigen Vereinsmitglied zuweisen. Abgehakte Buchungen bleiben beim
        Sammelkonto.
      </p>
      <BorrowedGamesByMeepleView
        meeples={meeples}
        canManageGames
        assignableMembers={assignableMembers}
      />
    </div>
  );
}
