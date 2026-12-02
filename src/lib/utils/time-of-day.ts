/**
 * Minutes-since-midnight math shared by every 00:00–24:00 `RangeSlider`
 * (Helferplan-Verfügbarkeit, Schichten-Schnellbearbeitung) — the slider
 * itself is fachfrei and only knows numbers, these functions bridge to/from
 * the `Date` values the write-side actions expect.
 */
import {
  berlinMinutesOfDay,
  berlinWallClockToDate,
} from "@/lib/utils/berlin-time";

export const MINUTES_PER_DAY = 24 * 60;

/** Minutes since midnight (Europe/Berlin wall clock, independent of the
 * runtime time zone, #930) for a given ISO datetime. */
export function minutesSinceMidnight(iso: string): number {
  return berlinMinutesOfDay(new Date(iso));
}

/** "14:30" from a minutes-since-midnight value. */
export function formatMinutesAsTime(minutes: number): string {
  const hours = Math.floor(minutes / 60)
    .toString()
    .padStart(2, "0");
  const mins = (minutes % 60).toString().padStart(2, "0");
  return `${hours}:${mins}`;
}

/** Combines a day's own date with a minutes-since-midnight value into the
 * Date the write-side actions expect — the day supplies the date, the
 * slider supplies the time of day (Berlin wall clock, #930; 1440 = midnight
 * of the next day). */
export function combineDateAndMinutes(dateIso: string, minutes: number): Date {
  const [year, month, day] = dateIso.slice(0, 10).split("-").map(Number);
  return berlinWallClockToDate(Date.UTC(year, month - 1, day, 0, minutes));
}

/** Minutes since midnight from an "HH:mm" time-input value (inverse of
 * {@link formatMinutesAsTime}); `fallback` for an empty/invalid value. */
export function timeStringToMinutes(time: string, fallback = 0): number {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : fallback;
}
