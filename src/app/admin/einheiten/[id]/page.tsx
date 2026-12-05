import { notFound } from "next/navigation";
import { prisma } from "@/lib/utils/prisma";
import { resolveUnitKeeper } from "@/lib/ludothek/unit-chain";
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

  const [contents, moves] = await Promise.all([
    prisma.gameCopy.findMany({
      where: { holdings: { some: { unitId: unit.id, endedAt: null } } },
      select: { id: true, slug: true, boardGame: { select: { title: true } } },
    }),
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

  return (
    <UnitDetailView
      unit={{
        id: unit.id,
        // Event-Units (#273) sind system-verwaltet und werden hier nicht
        // verlinkt — direkt aufgerufen zeigt diese Detailseite sie
        // pragmatisch als "Regal" an, statt eine dritte Anzeigevariante
        // für einen Pfad zu bauen, der praktisch nicht vorkommt.
        kind: unit.kind as "BOX" | "SHELF",
        code: unit.code,
        label: unit.label,
        locationNote: unit.locationNote,
        category: unit.category,
        gameCount: contents.length,
        keeperMeepleId: unit.keeperMeepleId,
        keeperName: keeper?.unit.keeper?.displayName ?? null,
        keeperInheritedFrom: keeper?.inheritedFrom ?? null,
        effectiveKeeperMeepleId: keeper?.unit.keeperMeepleId ?? null,
        keeperProfilePictureUrl: keeper?.unit.keeper?.profilePictureUrl ?? null,
        keeperProfilePictureVisibility:
          keeper?.unit.keeper?.profilePictureVisibility ?? "INTERN",
        retired: unit.retiredAt !== null,
      }}
      menuContext={{
        eventTargets: await loadEventMoveTargets(),
        // Event-Units sind system-verwaltet (#273) und kein Umlager-Ziel.
        moveOptions: allUnits
          .filter((u) => u.kind !== "EVENT")
          .map((u) => ({
            id: u.id,
            code: u.code,
            label: u.label,
            parentUnitId: u.parentUnitId,
            retired: u.retiredAt !== null,
          })),
        keeperOptions,
        selfMeepleId: currentMeeple.id,
      }}
      contents={contents.map((copy) => ({
        id: copy.id,
        title: copy.boardGame.title,
        slug: copy.slug,
      }))}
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
