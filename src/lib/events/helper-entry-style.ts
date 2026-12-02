import {
  formatHoursLabel,
  helperDayKey,
  ratioColor,
  type HelperLoad,
} from "@/lib/events/helper-overview";

/** Darstellung eines Helfer-Eintrags im Schichtplan (#916): Grundfarbe zeigt,
 * wie viel Zeit die Person an **diesem** Tag hat (relativ zu den anderen
 * Helfern des Tages), die Füllung wie viel davon schon verplant ist. */
export type HelperEntryStyle = {
  /** Rahmenfarbe (voll deckend). */
  borderColor: string;
  /** Füllung von links nach rechts — Anteil verplant/verfügbar, 0–100. */
  fillPercent: number;
  /** CSS-Hintergrund (Füllung links, Rest transparent). */
  background: string;
  /** Tooltip/`aria-label` mit allen Zahlen. */
  label: string;
  /** Kurzangabe „2h/4h“ (verplant/verfügbar), mit „+“ hinter dem verplanten
   * Wert bei Einsatz in einer Rolle ohne Schichtplanung: „2h+/4h“ (#973). */
  loadLabel: string;
};

const FILL_ALPHA = 0.28;

/** Grundfarben-Verhältnis: 1 = meiste verfügbare Zeit des Tages (grün), 0 =
 * wenigste (rot); bei min = max (oder nur einer Person) grün. */
export function availabilityRatio(
  offeredMinutes: number,
  range: { min: number; max: number },
): number {
  if (range.max <= range.min) return 1;
  return (offeredMinutes - range.min) / (range.max - range.min);
}

/** Füllungsanteil in ganzen Prozent, auf 0–100 begrenzt. */
export function fillPercentOf(
  bookedMinutes: number,
  offeredMinutes: number,
): number {
  if (offeredMinutes <= 0) return 0;
  return Math.min(
    100,
    Math.max(0, Math.round((bookedMinutes / offeredMinutes) * 100)),
  );
}

/** Stil eines Helfer-Eintrags am Tag `dayDate`; `null`, wenn für die Person an
 * diesem Tag keine Verfügbarkeit bekannt ist (dann bleibt der Eintrag neutral). */
export function helperEntryStyle(
  load: HelperLoad,
  helperId: string,
  dayDate: string,
): HelperEntryStyle | null {
  const day = load.byDay[helperDayKey(helperId, dayDate)];
  const range = load.offeredRangeByDate[dayDate.slice(0, 10)];
  if (!day || !range) return null;

  const base = ratioColor(availabilityRatio(day.offeredMinutes, range));
  const fillPercent = fillPercentOf(day.bookedMinutes, day.offeredMinutes);
  const fill = ratioColor(
    availabilityRatio(day.offeredMinutes, range),
    FILL_ALPHA,
  );
  const total = load.minutesByHelper[helperId] ?? 0;
  return {
    borderColor: base,
    fillPercent,
    background: `linear-gradient(to right, ${fill} ${fillPercent}%, transparent ${fillPercent}%)`,
    loadLabel: `${formatHoursLabel(day.bookedMinutes)}${day.hasListRole ? "+" : ""}/${formatHoursLabel(day.offeredMinutes)}`,
    label: `Verfügbar ${formatHoursLabel(day.offeredMinutes)} · verplant ${formatHoursLabel(day.bookedMinutes)} (${fillPercent} %) · gesamt ${formatHoursLabel(total)}, Ø ${formatHoursLabel(load.averageMinutes)}`,
  };
}
