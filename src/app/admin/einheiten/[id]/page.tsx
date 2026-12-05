import { notFound } from "next/navigation";
import { prisma } from "@/lib/utils/prisma";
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
    prisma.storageUnit.findUnique({
      where: { id },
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
    prisma.meeple.findMany(),
    // Ziele des Umlagerns; Event-Units sind system-verwaltet (#273).
    prisma.storageUnit.findMany({
      where: { kind: { not: "EVENT" } },
      orderBy: { code: "asc" },
      select: {
        id: true,
        code: true,
        label: true,
        parentUnitId: true,
        retiredAt: true,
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

  return (
    <UnitDetailView
      unit={{
        id: unit.id,
        code: unit.code,
        // Event-Units (#273) sind system-verwaltet und werden hier nicht
        // verlinkt — direkt aufgerufen zeigt diese Detailseite sie
        // pragmatisch als "Regal" an, statt eine dritte Anzeigevariante
        // für einen Pfad zu bauen, der praktisch nicht vorkommt.
        kind: unit.kind as "BOX" | "SHELF",
        label: unit.label,
        locationNote: unit.locationNote,
        category: unit.category,
        keeperMeepleId: unit.keeperMeepleId,
        keeperName: unit.keeper?.displayName ?? null,
        keeperProfilePictureUrl: unit.keeper?.profilePictureUrl ?? null,
        keeperProfilePictureVisibility:
          unit.keeper?.profilePictureVisibility ?? "INTERN",
        retired: unit.retiredAt !== null,
      }}
      eventTargets={await loadEventMoveTargets()}
      moveOptions={allUnits.map(({ retiredAt, ...option }) => ({
        ...option,
        retired: retiredAt !== null,
      }))}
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
      selfMeepleId={currentMeeple.id}
      keeperOptions={keeperOptions}
    />
  );
}
