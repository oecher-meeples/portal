/** Ordner der Spiel-Cover im Blob-Speicher (#1061) — öffentlich lesbar, siehe
 * `PUBLIC_BLOB_PREFIXES`. */
export const BOARD_GAME_COVER_PREFIX = "board-game-covers";

/** Länge des Zufalls-Suffixes aus `withRandomSuffix()` samt Bindestrich. */
const STORED_NAME = /^(.+)-[\w-]{11}\.\w+$/;

function fileName(url: string) {
  return url.split(/[?#]/)[0].split("/").pop() ?? "";
}

/** Dateiname der Quelle als Name der eigenen Kopie: BGG-Bilder heißen
 * dauerhaft `pic<Nr>`, so lässt sich die Herkunft wiedererkennen. */
export function coverNameFromSource(url: string): string {
  const stem = fileName(url).replace(/\.\w+$/, "");
  return stem.replace(/[^\w-]+/g, "-").slice(0, 60) || "cover";
}

/** Ob `coverUrl` das Bild unter `sourceUrl` zeigt: dieselbe URL oder unsere
 * Kopie davon. Ohne Server-Abhängigkeiten, auch für den Client. */
export function showsSameCover(
  coverUrl: string | null,
  sourceUrl: string | null,
): boolean {
  if (coverUrl === sourceUrl) return true;
  if (!coverUrl || !sourceUrl) return false;
  if (!coverUrl.includes(`/${BOARD_GAME_COVER_PREFIX}/`)) return false;
  const stored = STORED_NAME.exec(fileName(coverUrl))?.[1];
  return stored === coverNameFromSource(sourceUrl);
}
