import { prisma } from "@/lib/utils/prisma";
import { previewDirectEventGamesMove } from "@/lib/events/event-unit-relocation";
import { ensureUnsortiertUnit } from "@/lib/ludothek/holdings";

/** Event-Einheit des gewählten Events (#741) — `null`, wenn es keine aktive hat. */
export async function findMovementEventUnit(eventId: string) {
  const unit = await prisma.storageUnit.findFirst({
    where: { eventId, retiredAt: null },
    select: { id: true, event: { select: { title: true } } },
  });
  return unit?.event
    ? { eventId, title: unit.event.title, unitId: unit.id }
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

/** Alles, was das Panel „Spiele bewegen" braucht — `null` ohne Einheit für das Event. */
export async function loadEventMovement(
  eventId: string,
): Promise<EventMovementData | null> {
  const target = await findMovementEventUnit(eventId);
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
