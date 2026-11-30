/**
 * Von/Bis-Bereichsfilter der Ludothek (Jahr, Bewertung, Komplexität):
 * beide Grenzen sind unabhängig voneinander setzbar; ist eine gesetzt, fällt
 * ein Titel ohne erfassten Wert heraus.
 */
export function matchesValueRange(
  value: number | null,
  from: number | undefined,
  to: number | undefined,
): boolean {
  if (from === undefined && to === undefined) return true;
  if (value === null) return false;
  return (
    (from === undefined || value >= from) && (to === undefined || value <= to)
  );
}
