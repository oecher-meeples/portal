import {
  formatHoursLabel,
  helperDayKey,
  ratioColor,
  type HelperLoad,
} from "@/lib/events/helper-overview";

/** Darstellung eines Helfer-Eintrags im Schichtplan (#916): Grundfarbe und
 * Füllung zeigen, wie viel der an **diesem** Tag verfügbaren Zeit schon
 * verplant ist — Rot = nichts, Grün = alles (#1020). */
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
  if (!day) return null;

  const fillPercent = fillPercentOf(day.bookedMinutes, day.offeredMinutes);
  const base = ratioColor(fillPercent / 100);
  const fill = ratioColor(fillPercent / 100, FILL_ALPHA);
  const total = load.minutesByHelper[helperId] ?? 0;
  return {
    borderColor: base,
    fillPercent,
    background: `linear-gradient(to right, ${fill} ${fillPercent}%, transparent ${fillPercent}%)`,
    loadLabel: `${formatHoursLabel(day.bookedMinutes)}${day.hasListRole ? "+" : ""}/${formatHoursLabel(day.offeredMinutes)}`,
    label: `Verfügbar ${formatHoursLabel(day.offeredMinutes)} · verplant ${formatHoursLabel(day.bookedMinutes)} (${fillPercent} %) · gesamt ${formatHoursLabel(total)}, Ø ${formatHoursLabel(load.averageMinutes)}`,
  };
}
