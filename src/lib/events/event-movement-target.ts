import { prisma } from "@/lib/utils/prisma";
import { pickOperationEvent } from "@/lib/events/upcoming";
import { previewDirectEventGamesMove } from "@/lib/events/event-unit-relocation";
import { ensureUnsortiertUnit } from "@/lib/ludothek/holdings";

/**
 * Welches Event bekommt die Umlager-Aktionen des Event-Betriebs (#718)? Das
 * laufende, sonst das nächste, sonst das zuletzt beendete — nur im
 * Betriebsfenster (#737) und nur unter Events, die eine Einheit haben.
 */
export const pickMovementEvent = pickOperationEvent;

export async function findMovementEventUnit() {
  const units = await prisma.storageUnit.findMany({
    where: {
      retiredAt: null,
      event: { is: { visibility: { not: "DRAFT" } } },
    },
    select: {
      id: true,
      event: {
        select: { id: true, title: true, startsAt: true, endsAt: true },
      },
    },
  });
  const candidates = units.flatMap((unit) =>
    unit.event ? [{ unitId: unit.id, ...unit.event }] : [],
  );
  const picked = pickMovementEvent(candidates);
  return picked
    ? { eventId: picked.id, title: picked.title, unitId: picked.unitId }
    : null;
}

export type EventMovementData = {
  eventId: string;
  eventTitle: string;
  eventUnitId: string;
  unsortiertUnitId: string;
  movableCount: number;
  skippedOnLoan: { gameCopyId: string; title: string }[];
};

/** Alles, was das Panel „Spiele bewegen" braucht — `null` ohne Event mit Einheit. */
export async function loadEventMovement(): Promise<EventMovementData | null> {
  const target = await findMovementEventUnit();
  if (!target) return null;
  const [unsortiert, preview] = await Promise.all([
    ensureUnsortiertUnit(),
    previewDirectEventGamesMove(target.eventId),
  ]);
  return {
    eventId: target.eventId,
    eventTitle: target.title,
    eventUnitId: target.unitId,
    unsortiertUnitId: unsortiert.id,
    ...preview,
  };
}
