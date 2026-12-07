/**
 * Nummernvergabe für das Anlegen mehrerer Einheiten (#1112) — rein, ohne
 * Datenbank, damit auch der Client-Dialog sie nutzen kann.
 */

/** Obergrenze pro Aufruf — schützt vor Tippfehlern wie 700 statt 70. */
export const BULK_UNIT_MAX = 200;

/** Platzhalter für die Nummer: ein alleinstehendes `x`. */
const PLACEHOLDER = /\bx\b/;

export function hasNumberPlaceholder(pattern: string): boolean {
  return PLACEHOLDER.test(pattern);
}

/**
 * Plant `count` neue Labels aus `pattern` ab Nummer 1. Nummern, deren Label
 * schon vergeben ist, werden übersprungen — `count` zählt die *neuen*
 * Einheiten, nicht die Zielzahl. Vergleich ohne Groß-/Kleinschreibung.
 */
export function planBulkUnitLabels(
  pattern: string,
  count: number,
  existingLabels: Iterable<string>,
): string[] {
  const taken = new Set(
    [...existingLabels].map((label) => label.trim().toLowerCase()),
  );
  const labels: string[] = [];
  for (let n = 1; labels.length < count; n += 1) {
    const label = pattern.trim().replace(PLACEHOLDER, String(n));
    if (!taken.has(label.toLowerCase())) labels.push(label);
  }
  return labels;
}
