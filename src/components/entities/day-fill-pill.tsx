import type { DayFill } from "@/lib/events/shift-day-fill";
import { ratioColor } from "@/lib/events/helper-overview";

/** Beschriftung für Tooltip und Screenreader: „X von Y Plätzen besetzt“. */
export function dayFillLabel(fill: DayFill | null): string {
  return fill
    ? `${fill.booked} von ${fill.places} Plätzen besetzt`
    : "Keine Plätze geplant";
}

/** Besetzungsgrad eines Tages als kleine Pille (#922): stufenlos Rot (0 %) bis
 * Grün (100 %) über denselben Verlauf wie Punkt und Helfer-Einträge, ohne
 * geplante Plätze ein Spiegelstrich. */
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
      className="text-foreground rounded-full border px-1.5 text-xs font-medium tabular-nums"
      style={{
        borderColor: ratioColor(ratio),
        backgroundColor: ratioColor(ratio, 0.25),
      }}
    >
      {fill.percent} %
    </span>
  );
}
