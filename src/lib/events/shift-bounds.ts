import { berlinMinutesOfDay } from "@/lib/utils/berlin-time";
import {
  MINUTES_PER_DAY,
  combineDateAndMinutes,
  formatMinutesAsTime,
} from "@/lib/utils/time-of-day";

/** Puffer für Auf- und Abbau vor/nach der Öffnungszeit (#920) — gleiche
 * Stunde wie im Schichtplan-Raster (`computeVisibleRange`). Einzige
 * Definition, Client und Server nutzen {@link shiftBoundsFor}. */
export const SHIFT_BOUNDS_BUFFER_MINUTES = 60;

type DayLike = {
  /** Kalendertag (UTC-Mitternacht) als Date oder ISO-String. */
  date: Date | string;
  /** Öffnungszeit des Tages (#811), `null`/fehlend = nicht hinterlegt. */
  startsAt?: Date | string | null;
  endsAt?: Date | string | null;
};

export type ShiftBounds = {
  minMinutes: number;
  maxMinutes: number;
  /** Dieselben Grenzen als Zeitpunkte (Berliner Wanduhr am Tag). */
  start: Date;
  end: Date;
};

/** Erlaubter Bereich einer Schicht: Öffnungszeit des Tages ±1 h, auf den
 * Kalendertag begrenzt. Ohne (oder mit unplausibler) Öffnungszeit der ganze
 * Tag 00:00–24:00. */
export function shiftBoundsFor(day: DayLike): ShiftBounds {
  const dateIso =
    typeof day.date === "string" ? day.date : day.date.toISOString();
  let minMinutes = 0;
  let maxMinutes = MINUTES_PER_DAY;
  if (day.startsAt && day.endsAt) {
    const opens = berlinMinutesOfDay(new Date(day.startsAt));
    // 00:00 als Ende heißt Mitternacht des Folgetags.
    const closes = berlinMinutesOfDay(new Date(day.endsAt)) || MINUTES_PER_DAY;
    if (opens < closes) {
      minMinutes = Math.max(0, opens - SHIFT_BOUNDS_BUFFER_MINUTES);
      maxMinutes = Math.min(
        MINUTES_PER_DAY,
        closes + SHIFT_BOUNDS_BUFFER_MINUTES,
      );
    }
  }
  return {
    minMinutes,
    maxMinutes,
    start: combineDateAndMinutes(dateIso, minMinutes),
    end: combineDateAndMinutes(dateIso, maxMinutes),
  };
}

/** Serverseitige Prüfung; liefert eine verständliche Fehlermeldung oder `null`. */
export function shiftBoundsError(
  bounds: ShiftBounds,
  startsAt: Date,
  endsAt: Date,
): string | null {
  if (startsAt >= bounds.start && endsAt <= bounds.end) return null;
  return `Die Schicht muss innerhalb der Öffnungszeit des Tages (±1 h für Auf- und Abbau) liegen: ${formatMinutesAsTime(bounds.minMinutes)}–${formatMinutesAsTime(bounds.maxMinutes)} Uhr.`;
}

/** Kürzt einen Bereich (Minuten) auf die Grenzen. `clamped` sagt, ob sich
 * etwas geändert hat. */
export function clampMinutesToBounds(
  range: [number, number],
  bounds: Pick<ShiftBounds, "minMinutes" | "maxMinutes">,
): { range: [number, number]; clamped: boolean } {
  const start = Math.min(
    Math.max(range[0], bounds.minMinutes),
    bounds.maxMinutes,
  );
  const end = Math.max(
    Math.min(range[1], bounds.maxMinutes),
    bounds.minMinutes,
  );
  return {
    range: [start, end],
    clamped: start !== range[0] || end !== range[1],
  };
}
