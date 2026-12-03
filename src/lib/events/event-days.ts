/**
 * `EventDay` derives its rows from `Event.startsAt`/`endsAt` (#150) — a pure date
 * range, no time-of-day. This is the single place that turns that range into the
 * list of calendar days it spans, reused by `createEvent`/`updateEvent`.
 */
import { berlinWallClockToDate } from "@/lib/utils/berlin-time";

/** Midnight UTC for the given date, so day comparisons/equality are exact. */
function toUtcMidnight(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

/** End of the UTC calendar day for `date` — 23:59:59.999. Used when persisting
 * `Event.endsAt` so a date-only range (#150) doesn't make the event look like
 * it already ended for most of its final day: `isEventCurrentlyRunning`,
 * `UPCOMING_EVENT_WHERE` and the Bring&Buy window (`src/lib/events/upcoming.ts`)
 * all compare `endsAt` against `new Date()`. */
export function endOfUtcDay(date: Date): Date {
  return new Date(toUtcMidnight(date).getTime() + 24 * 60 * 60 * 1000 - 1);
}

/** Every calendar day from `startsAt` to `endsAt` (inclusive), each at UTC midnight.
 * A missing `endsAt` is a single-day event. */
export function enumerateEventDates(
  startsAt: Date,
  endsAt: Date | null,
): Date[] {
  const start = toUtcMidnight(startsAt);
  const end = toUtcMidnight(endsAt ?? startsAt);

  const dates: Date[] = [];
  for (
    let day = start;
    day.getTime() <= end.getTime();
    day = new Date(day.getTime() + 24 * 60 * 60 * 1000)
  ) {
    dates.push(day);
  }
  return dates;
}

/** Standard-Öffnungszeit eines neuen Event-Tags (#811), Wanduhr in Europe/Berlin. */
export const DEFAULT_OPENING_START = "10:00";
export const DEFAULT_OPENING_END = "22:00";

/** Der Zeitpunkt, an dem die Berliner Wanduhr am (UTC-Mitternacht-)`day` `time`
 * ("HH:mm") zeigt — unabhängig von der Server-Zeitzone, sommerzeitfest. */
export function berlinTimeOnDay(day: Date, time: string): Date {
  const [hours, minutes] = time.split(":").map(Number);
  return berlinWallClockToDate(
    Date.UTC(
      day.getUTCFullYear(),
      day.getUTCMonth(),
      day.getUTCDate(),
      hours,
      minutes,
    ),
  );
}
