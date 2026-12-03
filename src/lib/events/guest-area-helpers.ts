import { prisma } from "@/lib/utils/prisma";

/** Ein Helfer-Gast mit Erklärer-Buchung, der gerade vor Ort ist (#822). */
export type AttendingHelperGuest = { guestId: string; name: string };

/**
 * Helfer-Gäste haben keinen Portalzugang und damit kein Erklärbär-Profil. Für
 * Spiele mit gesetztem „Erklärer gesucht“ gelten die Gäste mit Buchung in einer
 * Erklärer-Rolle (`grantsPermissionKey = "event:explainer"`) trotzdem als
 * Ansprechpartner — ohne Stufe, Kontakt oder Profil. Anwesend = jetzt innerhalb
 * der gebuchten Zeit (Erklärer sind Füller: gemeldete Verfügbarkeit) und nicht
 * gerade in einer anderen Schicht. Does not check whether the event is running.
 */
export async function getAttendingHelperGuests(
  boardGameId: string,
  eventId: string,
  now: Date = new Date(),
): Promise<AttendingHelperGuest[]> {
  const game = await prisma.boardGame.findUnique({
    where: { id: boardGameId },
    select: { explainerWanted: true },
  });
  if (!game?.explainerWanted) return [];

  const explainerBookings = await prisma.shiftBooking.findMany({
    where: {
      guestId: { not: null },
      startsAt: { lte: now },
      endsAt: { gt: now },
      shift: { eventId, role: { grantsPermissionKey: "event:explainer" } },
    },
    select: { guest: { select: { id: true, name: true } } },
  });
  const guests = new Map(
    explainerBookings.flatMap((booking) =>
      booking.guest ? [[booking.guest.id, booking.guest.name] as const] : [],
    ),
  );
  if (guests.size === 0) return [];

  const busy = await prisma.shiftBooking.findMany({
    where: {
      guestId: { in: [...guests.keys()] },
      startsAt: { lte: now },
      endsAt: { gt: now },
      shift: { eventId, role: { hasShifts: true } },
    },
    select: { guestId: true },
  });
  const busyIds = new Set(busy.map((booking) => booking.guestId));

  return [...guests]
    .filter(([guestId]) => !busyIds.has(guestId))
    .map(([guestId, name]) => ({ guestId, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
}
