import { MINUTES_PER_DAY, minutesSinceMidnight } from "@/lib/utils/time-of-day";

/** Anzahl zugewiesener Blöcke, die nach dem Ändern des Ziel-Zeitraums (in
 * Minuten seit Mitternacht, Berliner Wanduhr) ganz oder teilweise außerhalb
 * liegen (#974). 00:00 als Ende zählt als Mitternacht des Folgetags. */
export function countBookingsOutsideRange(
  range: [number, number],
  bookings: { startsAt: Date | string; endsAt: Date | string }[],
): number {
  return bookings.filter((booking) => {
    const start = minutesSinceMidnight(
      new Date(booking.startsAt).toISOString(),
    );
    const end =
      minutesSinceMidnight(new Date(booking.endsAt).toISOString()) ||
      MINUTES_PER_DAY;
    return start < range[0] || end > range[1];
  }).length;
}

/** Warntext über dem Regler; `null`, wenn alle Buchungen im Zeitraum liegen. */
export function invalidBookingsLabel(count: number): string | null {
  if (count <= 0) return null;
  return count === 1
    ? "1 ungültige Schichtbuchung"
    : `${count} ungültige Schichtbuchungen`;
}
