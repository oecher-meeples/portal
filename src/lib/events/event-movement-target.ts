import { prisma } from "@/lib/utils/prisma";
import { isEventRunningAt } from "@/lib/events/upcoming";
import { previewDirectEventGamesMove } from "@/lib/events/event-unit-relocation";
import { ensureUnsortiertUnit } from "@/lib/ludothek/holdings";

type Window = { startsAt: Date; endsAt: Date | null };

/**
 * Welches Event bekommt die Umlager-Aktionen des Event-Betriebs (#718)? Das
 * laufende, sonst das nächste anstehende, sonst das zuletzt beendete — nur
 * unter Events, die eine Einheit haben (Packen davor, Aufräumen danach).
 */
export function pickMovementEvent<T extends Window>(
  events: T[],
  now: Date = new Date(),
): T | null {
  const running = events.find((event) => isEventRunningAt(event, now));
  if (running) return running;

  const upcoming = events
    .filter((event) => event.startsAt > now)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  if (upcoming[0]) return upcoming[0];

  const ended = events
    .filter((event) => event.endsAt && event.endsAt < now)
    .sort((a, b) => (b.endsAt?.getTime() ?? 0) - (a.endsAt?.getTime() ?? 0));
  return ended[0] ?? null;
}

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
