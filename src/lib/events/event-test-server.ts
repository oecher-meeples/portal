import "server-only";
import { cookies } from "next/headers";
import { prisma } from "@/lib/utils/prisma";
import { EVENT_TEST_COOKIE } from "@/lib/events/event-test-flag";

/** Event-Id aus dem Cookie — `null` ohne Flag oder außerhalb eines Requests (Cron, Skripte). */
export async function readEventTestEventId(): Promise<string | null> {
  try {
    return (await cookies()).get(EVENT_TEST_COOKIE)?.value || null;
  } catch {
    return null;
  }
}

/** Das Test-Event, wenn das Flag gesetzt ist und das Event noch existiert. */
export async function findEventTestEvent() {
  const eventId = await readEventTestEventId();
  if (!eventId) return null;
  return prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, title: true, startsAt: true, endsAt: true },
  });
}

/**
 * Zustand für den Banner: `active` mit Titel, `stale`, wenn das Cookie auf ein
 * gelöschtes Event zeigt (der Browser räumt dann Cookie und `localStorage`),
 * sonst `off`.
 */
export async function getEventTestState(): Promise<
  | { kind: "off" }
  | { kind: "active"; eventId: string; title: string }
  | { kind: "stale" }
> {
  const eventId = await readEventTestEventId();
  if (!eventId) return { kind: "off" };
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { title: true },
  });
  return event
    ? { kind: "active", eventId, title: event.title }
    : { kind: "stale" };
}
