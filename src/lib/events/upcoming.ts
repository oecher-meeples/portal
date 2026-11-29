import { prisma } from "@/lib/utils/prisma";
import { helperPhasesAtLeast } from "@/lib/events/helper-phase";
import {
  findEventTestEvent,
  readEventTestEventId,
} from "@/lib/events/event-test-server";

/**
 * "Kommend" heißt: noch nicht beendet — inklusive Events ohne Enddatum.
 * Eine Definition, damit Helferplan, Flohmarkt-Kasse und Marktansicht
 * nicht auseinanderlaufen.
 */
export const UPCOMING_EVENT_WHERE = {
  OR: [{ endsAt: null }, { endsAt: { gte: new Date() } }],
} as const;

export function findUpcomingEvents<
  S extends Record<string, boolean> = { id: true; title: true },
>(select?: S) {
  return prisma.event.findMany({
    where: { OR: [{ endsAt: null }, { endsAt: { gte: new Date() } }] },
    orderBy: { startsAt: "asc" },
    select: (select ?? { id: true, title: true }) as S,
  });
}

/**
 * Pure Zeitfenster-Prädikat: läuft dieses Event gerade (schon gestartet,
 * noch nicht beendet)? Geteilte Grundlage für `isEventCurrentlyRunning()`
 * (DB-Lookup per Id) und Aufrufer, die das Event bereits geladen haben
 * (z. B. HelferPage, #338) — keine zweite Kopie der startsAt/endsAt-
 * Fensterprüfung.
 */
export function isEventRunningAt(
  event: { startsAt: Date; endsAt: Date | null },
  now: Date = new Date(),
): boolean {
  return (
    event.startsAt <= now && (event.endsAt === null || event.endsAt >= now)
  );
}

/**
 * True only while an event is actually happening — started, not yet ended.
 * Stricter than `UPCOMING_EVENT_WHERE`, which also matches events that
 * haven't started yet. Used to gate unauthenticated guest-area actions,
 * where a caller could otherwise pass any `eventId` and pull data for an
 * event that isn't currently open to guests (see ADR 0005).
 */
export async function isEventCurrentlyRunning(
  eventId: string,
): Promise<boolean> {
  const event = await prisma.event.findFirst({
    where: { id: eventId },
    select: { id: true, startsAt: true, endsAt: true },
  });
  return event !== null && (await isEventRunning(event));
}

/**
 * Läuft dieses (bereits geladene) Event — oder ist es das per „Event-Test“
 * (#742) simulierte? Die eine Stelle für alle Aufrufer, die ein geladenes
 * Event prüfen; die reine Zeitprüfung bleibt `isEventRunningAt`.
 */
export async function isEventRunning(
  event: { id: string; startsAt: Date; endsAt: Date | null },
  now: Date = new Date(),
): Promise<boolean> {
  return (
    isEventRunningAt(event, now) || (await readEventTestEventId()) === event.id
  );
}

/**
 * True while at least one upcoming event has an open helper request
 * (`Event.helperPhase` ab "Helfer gesucht", #155/#676) — gates both the Dashboard-Karte and the
 * "Helferplan" nav entry (see sidebar.tsx/app-shell.tsx).
 */
export async function hasOpenHelperRequest(): Promise<boolean> {
  const event = await findOpenHelperRequestEvent();
  return event !== null;
}

/** The earliest upcoming event with an open helper request, if any — feeds
 * the Dashboard-Karte's link target (#155). the helper phase is the
 * signal an admin uses to open Helferplanung to Meeples early, so it applies
 * regardless of visibility — even an Entwurf-Event recruits helpers once
 * this flag is set (see setHelperAvailability, same rule server-side). */
export async function findOpenHelperRequestEvent() {
  return prisma.event.findFirst({
    where: {
      helperPhase: { in: helperPhasesAtLeast("SEEKING") },
      OR: [{ endsAt: null }, { endsAt: { gte: new Date() } }],
    },
    orderBy: { startsAt: "asc" },
    select: { id: true, title: true },
  });
}

/** Kommende Events, die für ein eingeloggtes Meeple sichtbar sind — Intern,
 * Öffentlich, oder Entwurf mit aktivem "Helfer suchen" (Helferplanung darf
 * dort schon vor der eigentlichen Freigabe beginnen). Grundlage für
 * /helfer, wo ein Meeple sich sonst für ein noch nicht freigegebenes Event
 * melden könnte. */
export function findUpcomingEventsVisibleToMembers<
  S extends Record<string, boolean> = { id: true; title: true },
>(select?: S) {
  return prisma.event.findMany({
    where: {
      AND: [
        {
          OR: [
            { visibility: { not: "DRAFT" } },
            { helperPhase: { in: helperPhasesAtLeast("SEEKING") } },
          ],
        },
        { OR: [{ endsAt: null }, { endsAt: { gte: new Date() } }] },
      ],
    },
    orderBy: { startsAt: "asc" },
    select: (select ?? { id: true, title: true }) as S,
  });
}

/**
 * The event happening right now, if any — for pages that aren't already
 * event-scoped (e.g. the public Ludothek detail page, #121) but still want
 * to show "im Raum"-style aggregates while a Spieleabend is running.
 */
export async function findCurrentEvent() {
  const testEvent = await findEventTestEvent();
  if (testEvent) return { id: testEvent.id };
  return prisma.event.findFirst({
    where: {
      startsAt: { lte: new Date() },
      OR: [{ endsAt: null }, { endsAt: { gte: new Date() } }],
    },
    orderBy: { startsAt: "asc" },
    select: { id: true },
  });
}

/** Vorlauf des Betriebsfensters: Packen, Planen, Bring&Buy-Ankündigung (#737, #211). */
export const EVENT_PREP_DAYS = 30;
/** Nachlauf des Betriebsfensters: Rückgabe, Aufräumen, Auswertung (#737). */
export const EVENT_FOLLOWUP_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Betriebsfenster eines Events: 30 Tage vor Beginn bis 14 Tage nach Ende (ohne Ende: nach Beginn). */
export function eventOperationWindow(event: {
  startsAt: Date;
  endsAt: Date | null;
}): { from: Date; until: Date } {
  return {
    from: new Date(event.startsAt.getTime() - EVENT_PREP_DAYS * DAY_MS),
    until: new Date(
      (event.endsAt ?? event.startsAt).getTime() + EVENT_FOLLOWUP_DAYS * DAY_MS,
    ),
  };
}

/** Liegt `now` im Betriebsfenster? Weiter als `isEventRunningAt` (nur für Anzeige/Umlagern, nicht für Verleih). */
export function isEventInOperationWindow(
  event: { startsAt: Date; endsAt: Date | null },
  now: Date = new Date(),
): boolean {
  const { from, until } = eventOperationWindow(event);
  return from <= now && now <= until;
}

/**
 * Standard-Event des Event-Betriebs (#720, #737, #741): unter den
 * Events im Betriebsfenster das laufende, sonst das nächste anstehende, sonst
 * das zuletzt beendete. `null`, wenn keines im Fenster liegt.
 */
export function pickOperationEvent<
  T extends { startsAt: Date; endsAt: Date | null },
>(events: T[], now: Date = new Date()): T | null {
  const inWindow = events.filter((event) =>
    isEventInOperationWindow(event, now),
  );
  const running = inWindow.find((event) => isEventRunningAt(event, now));
  if (running) return running;

  const upcoming = inWindow
    .filter((event) => event.startsAt > now)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  if (upcoming[0]) return upcoming[0];

  const ended = inWindow
    .filter((event) => event.endsAt && event.endsAt < now)
    .sort((a, b) => (b.endsAt?.getTime() ?? 0) - (a.endsAt?.getTime() ?? 0));
  return ended[0] ?? null;
}

/** Noch kommende Events für den Kalender auf /news (#678): alle außer
 * Entwurf — ob ein Meeple oder Gast sie sieht, entscheidet `isEventVisible()`
 * in `lib/content/calendar.ts`. */
export function findCalendarUpcomingEvents(limit?: number) {
  return prisma.event.findMany({
    where: {
      visibility: { not: "DRAFT" },
      OR: [{ endsAt: null }, { endsAt: { gte: new Date() } }],
    },
    orderBy: { startsAt: "asc" },
    take: limit,
    select: {
      slug: true,
      title: true,
      startsAt: true,
      endsAt: true,
      location: true,
      visibility: true,
    },
  });
}

function bringAndBuyWindowEnd(now: Date): Date {
  const windowEnd = new Date(now);
  windowEnd.setDate(windowEnd.getDate() + EVENT_PREP_DAYS);
  return windowEnd;
}

/**
 * True once a single event's Bring&Buy market should be visible to guests
 * (#211): the event has the flag, hasn't ended yet, and starts within the
 * next `EVENT_PREP_DAYS` days. Kept as a pure function so callers
 * that already loaded one event (e.g. the guest route) don't need a query.
 */
export function isBringAndBuyMarketOpen(
  event: { hasBringAndBuyMarket: boolean; startsAt: Date; endsAt: Date | null },
  now: Date = new Date(),
): boolean {
  if (!event.hasBringAndBuyMarket) return false;
  if (event.endsAt !== null && event.endsAt < now) return false;
  return event.startsAt <= bringAndBuyWindowEnd(now);
}

/** Events with an open Bring&Buy market (#211) — same window as `isBringAndBuyMarketOpen`. */
export function findUpcomingBringAndBuyEvents<
  S extends Record<string, boolean> = { id: true; title: true },
>(select?: S, now: Date = new Date()) {
  return prisma.event.findMany({
    where: {
      hasBringAndBuyMarket: true,
      startsAt: { lte: bringAndBuyWindowEnd(now) },
      OR: [{ endsAt: null }, { endsAt: { gte: now } }],
    },
    orderBy: { startsAt: "asc" },
    select: (select ?? { id: true, title: true }) as S,
  });
}

/**
 * Picks the event the user asked for, falling back to the next upcoming one.
 * Returns null when there is no event at all.
 */
export function resolveSelectedEventId(
  events: { id: string }[],
  requestedEventId: string | undefined,
): string | null {
  if (
    requestedEventId &&
    events.some((event) => event.id === requestedEventId)
  ) {
    return requestedEventId;
  }
  return events[0]?.id ?? null;
}
