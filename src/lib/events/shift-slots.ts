/**
 * Schicht-Raster (#768): Der Schichtplan arbeitet nicht in festen 30-Minuten-
 * Zeilen, sondern in Schichten der in den Einstellungen gepflegten Größe
 * (Default 2 h). Dieses Modul ist rein (kein Prisma) und wird von Editor,
 * Export und der serverseitigen Prüfung gemeinsam benutzt.
 */

import { computeVisibleRange } from "@/lib/events/shift-plan";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const HALF_HOUR_MS = HOUR_MS / 2;

export const DEFAULT_SHIFT_SIZE_MINUTES = 120;
export const SHIFT_SIZE_OPTIONS_MINUTES = [60, 120, 180] as const;

export function isValidShiftSize(minutes: number): boolean {
  return (SHIFT_SIZE_OPTIONS_MINUTES as readonly number[]).includes(minutes);
}

/** Rundet auf die nächste volle Stunde (ab :30 auf, sonst ab). Whole-hour-
 * Zeitzonen (Europe/Berlin) machen die UTC-Rechnung gleichwertig. */
export function roundToNearestHour(date: Date): Date {
  return new Date(Math.round(date.getTime() / HOUR_MS) * HOUR_MS);
}

/** Rundet auf die nächste halbe Stunde — für das Schichtende, damit die
 * letzte Schicht auch 2,5 h lang sein darf. */
export function roundToNearestHalfHour(date: Date): Date {
  return new Date(Math.round(date.getTime() / HALF_HOUR_MS) * HALF_HOUR_MS);
}

/**
 * Schichtgrenzen für einen Zeitraum: beginnt zur vollen Stunde (krumme
 * Öffnungszeiten werden auf/ab gerundet, das Ende auf die halbe Stunde), jede Schicht ist `sizeMinutes`
 * lang — nur die letzte darf kürzer oder länger sein (zwischen der halben
 * und der anderthalbfachen Schichtlänge bei 2 h: 1 h bis 2,5 h), damit keine
 * Teilschicht entsteht. Liefert `Schichtzahl + 1` Zeitpunkte.
 */
export function buildShiftBoundaries(
  range: { start: Date; end: Date },
  sizeMinutes: number,
): Date[] {
  const start = roundToNearestHour(range.start);
  let end = roundToNearestHalfHour(range.end);
  if (end.getTime() - start.getTime() < HOUR_MS) {
    end = new Date(start.getTime() + HOUR_MS);
  }
  const total = (end.getTime() - start.getTime()) / MINUTE_MS;
  const extra = Math.min(30, sizeMinutes / 2);
  const fullShifts = Math.max(
    0,
    Math.ceil((total - sizeMinutes - extra) / sizeMinutes),
  );
  const boundaries: Date[] = [];
  for (let index = 0; index <= fullShifts; index++) {
    boundaries.push(
      new Date(start.getTime() + index * sizeMinutes * MINUTE_MS),
    );
  }
  boundaries.push(end);
  return boundaries;
}

/** Index der Grenze, die `time` am nächsten liegt; `floor`/`ceil` runden
 * stattdessen ab/auf (Zielfenster sollen ihre Schichten nie verkleinern). */
export function boundaryIndex(
  boundaries: Date[],
  time: Date,
  mode: "nearest" | "floor" | "ceil" = "nearest",
): number {
  const t = time.getTime();
  if (t <= boundaries[0].getTime()) return 0;
  const last = boundaries.length - 1;
  if (t >= boundaries[last].getTime()) return last;
  let index = 0;
  while (boundaries[index + 1].getTime() <= t) index++;
  if (boundaries[index].getTime() === t) return index;
  if (mode === "floor") return index;
  if (mode === "ceil") return index + 1;
  const before = t - boundaries[index].getTime();
  const after = boundaries[index + 1].getTime() - t;
  return before <= after ? index : index + 1;
}

export function isOnBoundary(boundaries: Date[], time: Date): boolean {
  return boundaries.some((boundary) => boundary.getTime() === time.getTime());
}

/**
 * Ob [startsAt, endsAt) aus ganzen Schichten besteht — beide Enden auf einer
 * Schichtgrenze, keine Teilschicht.
 */
export function isWholeShiftRange(
  boundaries: Date[],
  startsAt: Date,
  endsAt: Date,
): boolean {
  return (
    isOnBoundary(boundaries, startsAt) &&
    isOnBoundary(boundaries, endsAt) &&
    endsAt.getTime() > startsAt.getTime()
  );
}

/**
 * Die erste Schicht, die vollständig im verfügbaren Zeitraum liegt und sich
 * mit keiner bereits gebuchten überschneidet — das Ergebnis eines Drops.
 */
export function findFirstFreeShift(
  boundaries: Date[],
  available: { start: Date; end: Date },
  bookedRanges: { start: Date; end: Date }[],
): { start: Date; end: Date } | null {
  for (let index = 0; index < boundaries.length - 1; index++) {
    const start = boundaries[index];
    const end = boundaries[index + 1];
    if (start < available.start || end > available.end) continue;
    const taken = bookedRanges.some(
      (booked) => booked.start < end && booked.end > start,
    );
    if (!taken) return { start, end };
  }
  return null;
}

/**
 * Schichtgrenzen eines Tages aus seinen Schicht-Zielfenstern (Rollen mit
 * Schichtplanung, `capacity > 0`; ohne solche alle) — ohne Zusatzpolster.
 * Derselbe Aufruf für Editor, Export und Server, damit alle dasselbe Raster
 * sehen.
 */
export function buildDayShiftBoundaries(
  day: { date: Date },
  shifts: { capacity: number; targetStartsAt: Date; targetEndsAt: Date }[],
  sizeMinutes: number,
): Date[] {
  const gridShifts = shifts.filter((shift) => shift.capacity > 0);
  const source = gridShifts.length > 0 ? gridShifts : shifts;
  return buildShiftBoundaries(
    computeVisibleRange(day, source, { pad: false }),
    sizeMinutes,
  );
}
