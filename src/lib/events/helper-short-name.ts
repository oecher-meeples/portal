/** Unter diesem Zoomfaktor steht nur der Vorname, darunter nur Initialen. */
const FIRST_NAME_BELOW = 0.85;
const INITIALS_BELOW = 0.6;

/** Anzeigename eines Helfers auf kleiner Zoomstufe im Schichtplan (#1053):
 * Vorname bzw. Initialen. Klammerzusätze wie „(Gast)“ entfallen dann. */
export function shortHelperName(name: string, scale: number): string {
  if (scale >= FIRST_NAME_BELOW) return name;
  const words = name
    .replace(/\([^)]*\)/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return name;
  if (scale >= INITIALS_BELOW) return words[0];
  return words
    .slice(0, 2)
    .map((word) => `${[...word][0].toLocaleUpperCase("de")}.`)
    .join("");
}
