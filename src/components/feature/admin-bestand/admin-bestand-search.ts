import { normaliseEan } from "@/lib/inventory/ean";
import { parseInventoryNumber } from "@/lib/ludothek/game-copy-inventory-number";
import { shortenScannedText } from "@/lib/short-id/short-id";

/** Welche Angaben eines Exemplars der Suchbegriff getroffen hat (#1029). */
export type AdminBestandMatch = {
  title: boolean;
  inventoryNumber: boolean;
  bggId: boolean;
  ean: string | null;
  alternateName: string | null;
};

const NO_MATCH: AdminBestandMatch = {
  title: false,
  inventoryNumber: false,
  bggId: false,
  ean: null,
  alternateName: null,
};

/**
 * Client-side search matching for the admin-bestand table (see
 * {@link AdminBestandView}). Titel und Alternativnamen matchen als Teilstring,
 * Inventarnummer, EAN und BGG-ID nur exakt — eine Zahl darf dabei mehrere
 * davon treffen, `inv-<n>` oder ein Exemplar-Link nur die Inventarnummer.
 * `null` = kein Treffer; ein leerer Suchbegriff liefert einen
 * Treffer ohne Hervorhebung.
 */
export function findAdminBestandMatch(
  game: {
    title: string;
    inventoryNumber: number | null;
    eans: string[];
    bggId: number | null;
    /** BGG-Alternativnamen, z. B. der deutsche Titel neben einem englischen
     * `title` — matcht genauso wie der Titel selbst (#187). */
    alternateNames?: string[];
  },
  search: string,
): AdminBestandMatch | null {
  const trimmed = search.trim();
  const term = trimmed.toLowerCase();
  if (!term) return NO_MATCH;

  const ean = normaliseEan(trimmed);
  const match: AdminBestandMatch = {
    title: game.title.toLowerCase().includes(term),
    inventoryNumber:
      game.inventoryNumber !== null &&
      game.inventoryNumber ===
        parseInventoryNumber(shortenScannedText(trimmed)),
    bggId: game.bggId !== null && String(game.bggId) === trimmed,
    ean: game.eans.includes(ean) ? ean : null,
    alternateName:
      game.alternateNames?.find((name) => name.toLowerCase().includes(term)) ??
      null,
  };

  return Object.values(match).some(Boolean) ? match : null;
}
