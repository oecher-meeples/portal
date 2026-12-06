import {
  requireAdminPermission,
  hasPermissionInCurrentView,
} from "@/lib/auth/session";
import { getCurrentUser } from "@/lib/auth/server";
import { countForeignBoardGameCovers } from "@/lib/ludothek/board-game-cover-pending";
import { buildAdminBoardGameRows } from "@/lib/ludothek/admin-bestand-rows";
import { countActiveMeepleHoldings } from "@/lib/ludothek/holdings-by-meeple";
import { countUnconfirmedHoldings } from "@/lib/ludothek/unconfirmed-holdings-queue";
import { getInventoryValueSummary } from "@/lib/ludothek/game-copy-acquisition-read";
import { AdminBestandView } from "@/components/feature/admin-bestand/admin-bestand-view";

const QUICK_FILTERS = ["ungeprueft", "mangel", "nicht-erfasst"] as const;

export default async function AdminBestandPage({
  searchParams,
}: {
  searchParams: Promise<{
    deinventarisiert?: string;
    ean?: string;
    filter?: string;
  }>;
}) {
  await requireAdminPermission("games:manage");
  const { deinventarisiert, ean, filter } = await searchParams;
  const showDeinventarised = deinventarisiert === "1";
  const defaultQuickFilter = QUICK_FILTERS.find((f) => f === filter);

  const user = await getCurrentUser();
  const canManageGames = user
    ? await hasPermissionInCurrentView(user.id, "games:manage")
    : false;
  // #796: „Titel löschen“ (Notfall-Werkzeug) nur für Admins.
  const canAdmin = user
    ? await hasPermissionInCurrentView(user.id, "admin:access")
    : false;

  const [
    rows,
    activeLoanCount,
    unconfirmedCount,
    valueSummary,
    foreignCoverCount,
  ] = await Promise.all([
    buildAdminBoardGameRows({ showDeinventarised }),
    countActiveMeepleHoldings(),
    countUnconfirmedHoldings(),
    getInventoryValueSummary(),
    canManageGames ? countForeignBoardGameCovers() : 0,
  ]);

  return (
    <AdminBestandView
      games={rows}
      showDeinventarised={showDeinventarised}
      defaultEan={ean}
      defaultQuickFilter={defaultQuickFilter}
      canManageGames={canManageGames}
      canAdmin={canAdmin}
      activeLoanCount={activeLoanCount}
      unconfirmedCount={unconfirmedCount}
      valueSummary={valueSummary}
      foreignCoverCount={foreignCoverCount}
    />
  );
}
