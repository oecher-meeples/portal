import { notFound } from "next/navigation";
import { prisma } from "@/lib/utils/prisma";
import { resolveUnitKeeper } from "@/lib/ludothek/unit-chain";
import { unitMoveTargets } from "@/lib/ludothek/unit-suggestions";
import { loadUnitGames } from "@/lib/ludothek/unit-games";
import { loadEventMoveTargets } from "@/lib/ludothek/unit-tree-move";
import { hasPermission } from "@/lib/auth/permissions";
import { requireMember } from "@/lib/auth/session";
import { getMembershipState } from "@/lib/members/meeples";
import { UnitDetailView } from "@/components/feature/admin-einheiten/unit-detail-view";
import { formatDateTime } from "@/lib/utils/format";

export default async function AdminEinheitDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // #522: offen für jedes aktive Mitglied (Self-Claim einer Einheit),
  // Verwaltung nur mit games:manage — requireMember setzt den
  // Mitgliedsstatus durch, den der frühere Eigen-Guard ausließ.
  const { user, meeple: currentMeeple } = await requireMember();
  const isAdmin = await hasPermission(user.id, "games:manage");
  const { id } = await params;

  const [unit, meeples, allUnits] = await Promise.all([
    prisma.storageUnit.findUnique({ where: { id } }),
    prisma.meeple.findMany(),
    // Alle Einheiten: Ziele des Umlagerns und Kette für den Verwahrer.
    prisma.storageUnit.findMany({
      orderBy: { code: "asc" },
      include: {
        codeAliases: { select: { code: true } },
        keeper: {
          select: {
            displayName: true,
            profilePictureUrl: true,
            profilePictureVisibility: true,
          },
        },
      },
    }),
  ]);
  if (!unit) {
    notFound();
  }

  const [games, eventTargets, moves] = await Promise.all([
    loadUnitGames(unit.id),
    loadEventMoveTargets(),
    prisma.storageUnitMove.findMany({
      where: { unitId: unit.id },
      orderBy: { startedAt: "desc" },
      include: {
        keeper: { select: { displayName: true } },
        recordedBy: { select: { displayName: true } },
      },
    }),
  ]);

  const keeperOptions = meeples
    .filter(
      (m) =>
        getMembershipState({
          meepleId: m.id,
          resignedAt: null,
          membershipEndsAt: null,
          anonymizedAt: m.anonymizedAt,
        }) !== "anonymisiert",
    )
    .map((m) => ({ id: m.id, displayName: m.displayName }));

  const keeper = resolveUnitKeeper(
    unit.id,
    new Map(allUnits.map((u) => [u.id, u])),
  );

  const moveOptions = allUnits.map((u) => ({
    id: u.id,
    code: u.code,
    label: u.label,
    parentUnitId: u.parentUnitId,
    retired: u.retiredAt !== null,
    event: u.kind === "EVENT",
    locked: u.locked,
    acceptsGames: u.acceptsGames,
    aliases: u.codeAliases.map((alias) => alias.code),
  }));
  const activeCount = games.filter((game) => !game.deinventorised).length;

  return (
    <UnitDetailView
      unit={{
        id: unit.id,
        kind: unit.kind,
        // Event-Units (#273) sind system-verwaltet.
        isEvent: unit.kind === "EVENT",
        code: unit.code,
        label: unit.label,
        locationNote: unit.locationNote,
        category: unit.category,
        gameCount: activeCount,
        deinventorisedCount: games.length - activeCount,
        keeperMeepleId: unit.keeperMeepleId,
        keeperName: keeper?.unit.keeper?.displayName ?? null,
        keeperInheritedFrom: keeper?.inheritedFrom ?? null,
        effectiveKeeperMeepleId: keeper?.unit.keeperMeepleId ?? null,
        keeperProfilePictureUrl: keeper?.unit.keeper?.profilePictureUrl ?? null,
        keeperProfilePictureVisibility:
          keeper?.unit.keeper?.profilePictureVisibility ?? "INTERN",
        retired: unit.retiredAt !== null,
        locked: unit.locked,
        acceptsGames: unit.acceptsGames,
      }}
      menuContext={{
        eventTargets,
        moveOptions,
        keeperOptions,
        selfMeepleId: currentMeeple.id,
      }}
      games={games}
      targets={[
        ...eventTargets,
        ...unitMoveTargets("", moveOptions, { units: false, games: true }),
      ]}
      moves={moves.map((move) => ({
        id: move.id,
        startedAt: formatDateTime(move.startedAt),
        endedAt: move.endedAt ? formatDateTime(move.endedAt) : null,
        keeperName: move.keeper?.displayName ?? null,
        locationNote: move.locationNote,
        recordedByName: move.recordedBy.displayName,
      }))}
      isAdmin={isAdmin}
    />
  );
}
