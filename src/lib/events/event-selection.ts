import { prisma } from "@/lib/utils/prisma";
import { pickOperationEvent } from "@/lib/events/upcoming";

/** Wie viele Events das Dropdown des Event-Betriebs anbietet (#741). */
export const EVENT_DROPDOWN_LIMIT = 10;

export type SelectableEvent = {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date | null;
};

/**
 * Die letzten Events, neueste zuerst — Auswahl des Event-Betriebs (#741).
 * Ohne Entwürfe, außer `includeDrafts` (Event-Test, #742: vor der Freigabe testen).
 */
export function listRecentEvents(
  limit: number = EVENT_DROPDOWN_LIMIT,
  { includeDrafts = false }: { includeDrafts?: boolean } = {},
): Promise<SelectableEvent[]> {
  return prisma.event.findMany({
    where: includeDrafts ? {} : { visibility: { not: "DRAFT" } },
    orderBy: { startsAt: "desc" },
    take: limit,
    select: { id: true, title: true, startsAt: true, endsAt: true },
  });
}

/**
 * Das gewählte Event: `?event=` wenn es unter `events` ist, sonst der Default
 * (#737): laufendes → nächstes bevorstehendes → letztes im Betriebsfenster.
 * `null`, wenn nichts davon zutrifft.
 */
export function resolveSelectedEvent<T extends SelectableEvent>(
  requestedId: string | undefined,
  events: T[],
  now: Date = new Date(),
): T | null {
  const requested = events.find((event) => event.id === requestedId);
  return requested ?? pickOperationEvent(events, now);
}
