import { cache } from "react";
import { prisma } from "@/lib/utils/prisma";
import {
  findUpcomingEventsVisibleToMembers,
  isEventRunning,
} from "@/lib/events/upcoming";
import { hasEventPermissionForMeeple } from "@/lib/events/event-rights";
import type { AutomatedNotificationDefinition } from "@/lib/notifications/registry";

/**
 * Laufendes Event, für das sich ein Erklärbär heute noch nicht mit „Ich bin
 * da" gemeldet hat (#338) — exakt die Bedingung, unter der der Helferplan
 * das An-/Abmelde-Banner zeigt (`app/helfer/page.tsx`: für Mitglieder
 * sichtbare Events, `isEventRunningAt`, ≥1 `ExplainerGame`). `cache()`, weil
 * `isTriggered` und `message` derselben Notification beide fragen.
 */
export const findPendingExplainerAttendanceEvent = cache(
  async (meepleId: string): Promise<{ id: string; title: string } | null> => {
    const [explainerGameCount, events] = await Promise.all([
      prisma.explainerGame.count({ where: { meepleId } }),
      findUpcomingEventsVisibleToMembers({
        id: true,
        title: true,
        startsAt: true,
        endsAt: true,
      }),
    ]);
    if (explainerGameCount === 0) return null;

    const now = new Date();
    const running = (
      await Promise.all(
        events.map(async (event) =>
          (await isEventRunning(event, now)) ? event : null,
        ),
      )
    ).filter((event) => event !== null);
    if (running.length === 0) return null;

    const permitted: typeof running = [];
    for (const event of running) {
      if (
        await hasEventPermissionForMeeple(meepleId, "event:explainer", event.id)
      ) {
        permitted.push(event);
      }
    }
    if (permitted.length === 0) return null;

    const attending = await prisma.explainerAttendance.findMany({
      where: { meepleId, eventId: { in: permitted.map((event) => event.id) } },
      select: { eventId: true },
    });
    const attendingIds = new Set(attending.map((row) => row.eventId));
    const pending = permitted.find((event) => !attendingIds.has(event.id));
    return pending ? { id: pending.id, title: pending.title } : null;
  },
);

/** Automatisierte Notification (#338 über #339): erinnert Erklärbären mit Recht
 * `event:explainer` bei laufendem Event an die tägliche Anmeldung — der Reset um 05:00 Uhr
 * (`attendance-cleanup.ts`) lässt sie am nächsten Eventtag wieder
 * erscheinen. `temporary`: weggeklickt kommt sie nach 18 h zurück. */
export const EXPLAINER_ATTENDANCE_REMINDER: AutomatedNotificationDefinition = {
  name: "explainer-attendance-reminder",
  label: "Erklärbär-Anmeldung",
  description:
    "Erscheint für Erklärbären mit Recht „event:explainer“, solange ein Event läuft und sie sich heute noch nicht mit „Ich bin da“ angemeldet haben. Die Anmeldung wird täglich um 05:00 Uhr zurückgesetzt; weggeklickt kommt der Hinweis nach 18 Stunden zurück.",
  type: "info",
  closeable: "temporary",
  isTriggered: async ({ meepleId }) =>
    meepleId !== null &&
    (await findPendingExplainerAttendanceEvent(meepleId)) !== null,
  defaultMessage:
    "„{event}“ läuft – melde dich im Helferplan mit „Ich bin da“ als Erklärbär an.",
  placeholders: { event: "Titel des laufenden Events" },
  placeholderValues: async ({ meepleId }) => {
    const event = meepleId
      ? await findPendingExplainerAttendanceEvent(meepleId)
      : null;
    return { event: event?.title ?? "Das Event" };
  },
};
