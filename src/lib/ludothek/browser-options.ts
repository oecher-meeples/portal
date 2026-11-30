/** Optionen für die Ludothek-Filter (Autocomplete-Vorschläge, Slider-Grenzen) — reine Logik. */

/** Every distinct mechanic across the Bestand, sorted — Autocomplete-Vorschläge
 * for the Mechanik-Filter and the Mechaniken-Multiselect on the title-edit
 * dialog (#124). */
export function listDistinctMechanics(games: { mechanics: string[] }[]) {
  return [...new Set(games.flatMap((game) => game.mechanics))].sort();
}

/** Every distinct category across the Bestand, sorted — Autocomplete-
 * Vorschläge for the Kategorie-Filter (#404), analog `listDistinctMechanics`. */
export function listDistinctCategories(games: { categories: string[] }[]) {
  return [...new Set(games.flatMap((game) => game.categories))].sort();
}

/** Obergrenze für den Dauer-Slider (Minuten) — höchste im Bestand erfasste
 * Spieldauer, aufgerundet auf 30-Minuten-Schritte, mindestens aber der
 * Standard-Fallback (#214-Folge). */
export function findMaxDurationBound(
  games: { playTimeMinutes: number | null }[],
  fallback = 120,
): number {
  const highest = Math.max(
    fallback,
    ...games.map((game) => game.playTimeMinutes ?? 0),
  );
  return Math.ceil(highest / 30) * 30;
}
