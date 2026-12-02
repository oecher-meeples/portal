import type { DayFill } from "@/lib/events/shift-day-fill";
import { ratioColor } from "@/lib/events/helper-overview";

/** Beschriftung für Tooltip und Screenreader: „X von Y Plätzen besetzt“. */
export function dayFillLabel(fill: DayFill | null): string {
  return fill
    ? `${fill.booked} von ${fill.places} Plätzen besetzt`
    : "Keine Plätze geplant";
}

/** Textfarbe auf der deckenden Pille: Rot/Orange hell, Gelb bis Grün dunkel,
 * damit die Zahl auch auf dem gelben aktiven Tab lesbar bleibt (#965). */
function pillTextColor(ratio: number): string {
  return ratio * 120 < 40 ? "#ffffff" : "#111111";
}

/** Besetzungsgrad (Tag, Rolle) als kleine Pille (#922, #965): stufenlos Rot
 * (0 %) bis Grün (100 %) über denselben Verlauf wie Punkt und Helfer-
 * Einträge, voll gefüllt ohne Deckkraft; ohne geplante Plätze ein
 * Spiegelstrich. */
export function DayFillPill({ fill }: { fill: DayFill | null }) {
  const label = dayFillLabel(fill);
  if (!fill) {
    return (
      <span
        role="img"
        aria-label={label}
        title={label}
        className="text-muted-foreground text-xs"
      >
        –
      </span>
    );
  }
  const ratio = fill.percent / 100;
  return (
    <span
      role="img"
      aria-label={`${fill.percent} %, ${label}`}
      title={label}
      className="rounded-full border px-1.5 text-xs font-medium tabular-nums"
      style={{
        borderColor: ratioColor(ratio),
        backgroundColor: ratioColor(ratio),
        color: pillTextColor(ratio),
      }}
    >
      {fill.percent} %
    </span>
  );
}
