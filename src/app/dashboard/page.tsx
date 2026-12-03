import { listDisputesReturnedTo } from "@/lib/ludothek/holding-disputes-read";
import { requireMember, hasPermissionInCurrentView } from "@/lib/auth/session";
import { prisma } from "@/lib/utils/prisma";
import { getInternalContent } from "@/lib/content/content";
import { countOpenLfgPostsOnWantToPlay } from "@/lib/content/lfg";
import { listImportantLinks } from "@/lib/links/links";
import { loadOwnPrivateCollectionDialogData } from "@/lib/ludothek/own-private-collection-dialog-data";
import {
  buildResignationNotice,
  countUpcomingShiftBookings,
  summariseMemberHoldings,
} from "@/lib/members/dashboard";
import { countUnconfirmedOwnBookings } from "@/lib/events/own-bookings";
import { findOpenHelperRequestEvent } from "@/lib/events/upcoming";
import { countWantedGamesWithoutMyLevel } from "@/lib/explainer/game-list-queries";
import { DashboardView } from "@/components/feature/dashboard/dashboard-view";
import { formatDatePlain } from "@/lib/utils/format";
import { findContactPeople } from "@/lib/members/recorded-by";

export default async function DashboardPage() {
  const { user, meeple, membershipState } = await requireMember();

  const [
    member,
    internalNews,
    holdings,
    units,
    ownOpenLfgCount,
    shiftBookings,
    wishlistLfgCount,
    importantLinks,
    openHelperRequestEvent,
    wantedExplainerGamesCount,
    unconfirmedShiftCount,
    privateCollection,
  ] = await Promise.all([
    prisma.member.findUnique({
      where: { meepleId: meeple.id },
      select: { id: true, membershipEndsAt: true },
    }),
    getInternalContent(),
    prisma.gameHolding.findMany({
      where: { endedAt: null },
      include: {
        gameCopy: {
          include: {
            boardGame: { select: { title: true, slug: true, imageUrl: true } },
          },
        },
      },
    }),
    prisma.storageUnit.findMany({
      select: { id: true, keeperMeepleId: true, retiredAt: true },
    }),
    prisma.lfgPost.count({
      where: { createdByMeepleId: meeple.id, closedAt: null },
    }),
    prisma.shiftBooking.findMany({
      where: { meepleId: meeple.id },
      select: { meepleId: true, shift: { select: { targetEndsAt: true } } },
    }),
    countOpenLfgPostsOnWantToPlay(meeple.id),
    listImportantLinks(),
    findOpenHelperRequestEvent(),
    countWantedGamesWithoutMyLevel(meeple.id),
    countUnconfirmedOwnBookings(meeple.id),
    loadOwnPrivateCollectionDialogData(meeple.id),
  ]);

  const canManageLinks = await hasPermissionInCurrentView(
    user.id,
    "links:manage",
  );

  const upcomingShiftCount = countUpcomingShiftBookings(
    meeple.id,
    shiftBookings,
  );

  const boardGameByHoldingId = new Map(
    holdings.map((h) => [h.id, h.gameCopy.boardGame]),
  );
  const summary = summariseMemberHoldings(
    meeple.id,
    member?.id ?? null,
    holdings,
    units,
  );

  const resignationNotice = buildResignationNotice(
    membershipState,
    member?.membershipEndsAt ?? null,
    summary.ownLoans.length + summary.ownUnitContents.length,
  );
  const disputes = member ? await listDisputesReturnedTo(member.id) : [];
  // #958: wer die offene Weitergabe gebucht hat und wann.
  const holdingById = new Map(holdings.map((h) => [h.id, h]));
  const bookers = await findContactPeople(
    summary.unconfirmedHoldings.flatMap((h) => {
      const recorder = holdingById.get(h.id)?.recordedByMeepleId;
      return recorder ? [recorder] : [];
    }),
  );
  const resignationNoticeView = resignationNotice
    ? {
        endsAt: formatDatePlain(resignationNotice.endsAt),
        openHoldingsCount: resignationNotice.openHoldingsCount,
      }
    : null;

  return (
    <DashboardView
      user={user}
      meepleId={meeple.id}
      internalNews={internalNews}
      privateCollection={privateCollection}
      ownLoansCount={summary.ownLoans.length}
      ownUnitContentsCount={summary.ownUnitContents.length}
      unconfirmedHoldings={summary.unconfirmedHoldings.map((h) => {
        const boardGame = boardGameByHoldingId.get(h.id)!;
        const row = holdingById.get(h.id);
        return {
          id: h.id,
          bookedBy: row ? (bookers.get(row.recordedByMeepleId) ?? null) : null,
          bookedAt: row?.startedAt,
          gameTitle: boardGame.title,
          boardGameSlug: boardGame.slug,
          imageUrl: boardGame.imageUrl,
        };
      })}
      disputes={disputes}
      ownOpenLfgCount={ownOpenLfgCount}
      upcomingShiftCount={upcomingShiftCount}
      wishlistLfgCount={wishlistLfgCount}
      importantLinks={importantLinks}
      canManageLinks={canManageLinks}
      resignationNotice={resignationNoticeView}
      isAusgetreten={membershipState === "ausgetreten"}
      openHelperRequestEvent={openHelperRequestEvent}
      wantedExplainerGamesCount={wantedExplainerGamesCount}
      unconfirmedShiftCount={unconfirmedShiftCount}
    />
  );
}
