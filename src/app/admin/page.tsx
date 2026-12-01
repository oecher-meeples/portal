import { requireAdminPermission } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { ADMIN_PERMISSIONS } from "@/lib/utils/nav-config";
import { prisma } from "@/lib/utils/prisma";
import { getMembershipState } from "@/lib/members/meeples";
import { isLoanHolding } from "@/lib/ludothek/holdings";
import { UNSORTIERT_CODE } from "@/lib/inventory/codes";
import { countActiveEvents } from "@/lib/members/dashboard";
import { getBlobStorageUsage } from "@/lib/admin/blob-storage";
import { getNeonStorageUsage } from "@/lib/admin/neon-storage";
import { getRateLimitAlerts } from "@/lib/auth/rate-limit-alerts";
import { getRecentAdminLogins } from "@/lib/auth/login-log";
import { listOpenPendingChanges } from "@/lib/members/pending-changes";
import { findEventPlanningStatuses } from "@/lib/events/planning-status";
import { countOpenDisputes } from "@/lib/ludothek/holding-disputes";
import { countOpenAnonymousLoans } from "@/lib/ludothek/anonymous-loans";
import { countUnconfirmedHoldings } from "@/lib/ludothek/unconfirmed-holdings-queue";
import { PendingChangeKind } from "@prisma/client";
import { AdminDashboardView } from "@/components/feature/admin-dashboard/admin-dashboard-view";

export default async function AdminDashboardPage() {
  const session = await requireAdminPermission([...ADMIN_PERMISSIONS]);
  // Login-Historie ist sensibel (IP/User-Agent privilegierter Konten) — nur
  // für admin:access selbst einsehbar, nicht für jede andere Admin-Permission
  // (#231).
  const canViewLoginHistory = await hasPermission(
    session.user.id,
    "admin:access",
  );
  // #440: je Kachel nur für die passende Berechtigung — je eigener Query,
  // damit niemand ohne bank:read z. B. IBAN-Antragszahlen sieht.
  const [canReadBank, canManageMembers, canManageGames, canManageEvents] =
    await Promise.all([
      hasPermission(session.user.id, "bank:read"),
      hasPermission(session.user.id, "members:manage"),
      hasPermission(session.user.id, "games:manage"),
      hasPermission(session.user.id, "events:manage"),
    ]);

  const [
    meeples,
    openLoanHoldings,
    openInvites,
    games,
    uncheckedGames,
    events,
    blobStorageUsage,
    neonStorageUsage,
    rateLimitAlerts,
    recentAdminLogins,
    openPendingChanges,
    unconfirmedHoldings,
    eventPlanning,
    anonymousLoans,
    openDisputes,
  ] = await Promise.all([
    prisma.meeple.findMany({
      select: {
        id: true,
        anonymizedAt: true,
        member: { select: { resignedAt: true, membershipEndsAt: true } },
      },
    }),
    prisma.gameHolding.findMany({
      where: { endedAt: null, vereinsmitgliedId: { not: null } },
      select: { vereinsmitgliedId: true, origin: true },
    }),
    prisma.invite.count({
      where: { redeemedAt: null, expiresAt: { gt: new Date() } },
    }),
    prisma.gameCopy.findMany({
      where: { status: { not: "DEINVENTARISED" } },
      select: {
        id: true,
        needsCompletenessCheck: true,
        holdings: {
          where: { endedAt: null },
          select: { unit: { select: { code: true } } },
        },
      },
    }),
    prisma.gameCopy.count({
      where: {
        status: { not: "DEINVENTARISED" },
        needsCompletenessCheck: true,
      },
    }),
    prisma.event.findMany({ select: { endsAt: true } }),
    // On-demand, uncached — see #224. Failure (missing token, Vercel API
    // hiccup) must not break the rest of the admin dashboard, so it degrades
    // to `null` and the card simply doesn't render (see AdminDashboardView).
    getBlobStorageUsage().catch(() => null),
    // Gleiche Fehler-Toleranz wie Blob-Storage (#240) — die Karte
    // entfällt einfach, statt das Dashboard zu blockieren.
    getNeonStorageUsage().catch(() => null),
    getRateLimitAlerts(),
    canViewLoginHistory ? getRecentAdminLogins() : Promise.resolve([]),
    canReadBank || canManageMembers
      ? listOpenPendingChanges()
      : Promise.resolve([]),
    canManageGames ? countUnconfirmedHoldings() : Promise.resolve(0),
    canManageEvents ? findEventPlanningStatuses() : Promise.resolve(null),
    canManageGames ? countOpenAnonymousLoans() : Promise.resolve(0),
    canManageGames ? countOpenDisputes() : Promise.resolve(0),
  ]);

  const activeMembers = meeples.filter(
    (m) =>
      getMembershipState({
        meepleId: m.id,
        resignedAt: m.member?.resignedAt ?? null,
        membershipEndsAt: m.member?.membershipEndsAt ?? null,
        anonymizedAt: m.anonymizedAt,
      }) === "registriert",
  ).length;
  const openLoans = openLoanHoldings.filter((h) => isLoanHolding(h)).length;
  const unregisteredGames = games.filter(
    (g) => g.holdings[0]?.unit?.code === UNSORTIERT_CODE,
  ).length;
  const ibanChanges = openPendingChanges.filter(
    (change) => change.kind === PendingChangeKind.IBAN,
  ).length;
  const stammdatenChanges = openPendingChanges.filter(
    (change) =>
      change.kind === PendingChangeKind.MEMBER_STAMMDATEN ||
      change.kind === PendingChangeKind.MEMBER_EMAIL,
  ).length;

  return (
    <AdminDashboardView
      stats={{
        activeMembers,
        openLoans,
        openInvites,
        gamesInStock: games.length,
        unregisteredGames,
        openChecks: uncheckedGames,
        activeEvents: countActiveEvents(events),
      }}
      eventPlanning={eventPlanning}
      openRequestCounts={{
        ibanChanges: canReadBank ? ibanChanges : null,
        stammdatenChanges: canManageMembers ? stammdatenChanges : null,
        unconfirmedHoldings: canManageGames ? unconfirmedHoldings : null,
        anonymousLoans: canManageGames ? anonymousLoans : null,
        openDisputes: canManageGames ? openDisputes : null,
      }}
      blobStorageUsage={blobStorageUsage}
      neonStorageUsage={neonStorageUsage}
      rateLimitAlerts={rateLimitAlerts}
      recentAdminLogins={canViewLoginHistory ? recentAdminLogins : null}
    />
  );
}
