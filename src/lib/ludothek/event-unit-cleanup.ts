import { prisma, type DbClient } from "@/lib/utils/prisma";
import { endOfUtcDay } from "@/lib/events/event-days";
import { collectUnitTree } from "@/lib/ludothek/event-unit-lifecycle";
import { applyUnitMove } from "@/lib/ludothek/unit-move";

/** Was mit einem für das Event angelegten Event-Regal passiert (#757). Dauer-Einheiten werden nur abgehängt. */
export type EventShelfDecision = "delete" | "retire";

export type EventUnitCleanupResult =
  { error: string } | { success: true; eventUnit: "deleted" | "retired" };

/** Hat das Event geendet? Ohne Ende gilt der Starttag als Ende. */
function hasEventEnded(
  event: { startsAt: Date; endsAt: Date | null },
  now: Date,
) {
  return (event.endsAt ?? endOfUtcDay(event.startsAt)) < now;
}

/**
 * Warum Aufräumen (noch) nicht geht (#757), sonst `null`: Event noch nicht
 * beendet oder noch Exemplare im Baum der Event-Einheit.
 */
export function eventUnitCleanupBlockedReason(
  event: { startsAt: Date; endsAt: Date | null },
  openCopies: number,
  now: Date = new Date(),
): string | null {
  if (!hasEventEnded(event, now)) {
    return "Aufräumen ist erst nach dem Ende des Events möglich.";
  }
  if (openCopies > 0) {
    return "In der Event-Einheit liegen noch Spiele — sie müssen zuerst umgelagert werden.";
  }
  return null;
}

/**
 * Räumt die Event-Einheit bewusst auf (#757), in einer Transaktion: Dauer-
 * Einheiten werden abgehängt (nie gelöscht), Event-Regale gelöscht
 * (Aufenthalte wandern auf die Eltern-Einheit) oder stillgelegt, danach wird
 * die Event-Einheit stillgelegt — oder gelöscht, wenn nie ein Aufenthalt auf
 * sie oder ihre verbliebenen Regale zeigte. `decisions` fehlt ein Regal,
 * wird es stillgelegt (zerstört nichts).
 */
export async function cleanupEventUnit(
  eventId: string,
  {
    actorMeepleId,
    decisions = {},
    now = new Date(),
  }: {
    actorMeepleId: string;
    decisions?: Record<string, EventShelfDecision>;
    now?: Date;
  },
): Promise<EventUnitCleanupResult> {
  return prisma.$transaction((tx) =>
    cleanupInTransaction(tx, eventId, actorMeepleId, decisions, now),
  );
}

async function cleanupInTransaction(
  tx: DbClient,
  eventId: string,
  actorMeepleId: string,
  decisions: Record<string, EventShelfDecision>,
  now: Date,
): Promise<EventUnitCleanupResult> {
  const root = await tx.storageUnit.findUnique({
    where: { eventId },
    include: { event: { select: { startsAt: true, endsAt: true } } },
  });
  if (!root || !root.event || root.retiredAt) {
    return { error: "Dieses Event hat keine aktive Event-Einheit." };
  }

  const treeIds = await collectUnitTree(tx, root.id);
  const openCopies = await tx.gameHolding.count({
    where: { unitId: { in: treeIds }, endedAt: null },
  });
  const blocked = eventUnitCleanupBlockedReason(root.event, openCopies, now);
  if (blocked) return { error: blocked };

  const units = await tx.storageUnit.findMany({
    where: { id: { in: treeIds.filter((id) => id !== root.id) } },
    select: {
      id: true,
      parentUnitId: true,
      createdForEventId: true,
      retiredAt: true,
      keeperMeepleId: true,
      locationNote: true,
    },
  });
  const active = units.filter((unit) => !unit.retiredAt);

  for (const unit of active.filter((u) => u.createdForEventId !== eventId)) {
    await applyUnitMove(tx, unit.id, {
      recordedByMeepleId: actorMeepleId,
      keeperMeepleId: unit.keeperMeepleId,
      locationNote: unit.locationNote,
      parentUnitId: null,
      system: true,
    });
  }

  const eventShelves = active
    .filter((u) => u.createdForEventId === eventId)
    .sort((a, b) => depthOf(b.id, units) - depthOf(a.id, units));
  const deleted = new Set<string>();
  for (const shelf of eventShelves) {
    if (decisions[shelf.id] === "delete") {
      await deleteEventShelf(tx, shelf, root.id, actorMeepleId);
      deleted.add(shelf.id);
    } else {
      await tx.storageUnit.update({
        where: { id: shelf.id },
        data: { retiredAt: now },
      });
    }
  }

  const remainingIds = [
    root.id,
    ...units
      .filter((u) => u.createdForEventId === eventId && !deleted.has(u.id))
      .map((u) => u.id),
  ];
  const history = await tx.gameHolding.count({
    where: { unitId: { in: remainingIds } },
  });
  if (history === 0) {
    await tx.storageUnit.delete({ where: { id: root.id } });
    return { success: true, eventUnit: "deleted" };
  }
  await tx.storageUnit.update({
    where: { id: root.id },
    data: { retiredAt: now },
  });
  return { success: true, eventUnit: "retired" };
}

function depthOf(
  id: string,
  units: { id: string; parentUnitId: string | null }[],
): number {
  const parentById = new Map(units.map((u) => [u.id, u.parentUnitId]));
  let depth = 0;
  for (
    let current = parentById.get(id);
    current && depth < 50;
    current = parentById.get(current)
  ) {
    depth += 1;
  }
  return depth;
}

/** Löscht ein Event-Regal: Aufenthalte und noch hängende Kinder wandern auf dessen Eltern-Einheit. */
async function deleteEventShelf(
  tx: DbClient,
  shelf: { id: string; parentUnitId: string | null },
  eventUnitId: string,
  actorMeepleId: string,
) {
  const parentUnitId = shelf.parentUnitId ?? eventUnitId;
  await tx.gameHolding.updateMany({
    where: { unitId: shelf.id },
    data: { unitId: parentUnitId },
  });
  const children = await tx.storageUnit.findMany({
    where: { parentUnitId: shelf.id },
    select: { id: true, keeperMeepleId: true, locationNote: true },
  });
  for (const child of children) {
    await applyUnitMove(tx, child.id, {
      recordedByMeepleId: actorMeepleId,
      keeperMeepleId: child.keeperMeepleId,
      locationNote: child.locationNote,
      parentUnitId,
      system: true,
    });
  }
  await tx.storageUnit.delete({ where: { id: shelf.id } });
}
