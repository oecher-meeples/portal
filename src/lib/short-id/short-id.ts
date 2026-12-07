import { isValidInventoryNumber } from "@/lib/ludothek/game-copy-inventory-number";

/**
 * QR-Short-IDs (Epic #542): jeder gedruckte Code kodiert
 * `https://short.oecher-meeples.org/id/<präfix>-<id>`. Die Short-Domain leitet
 * extern auf `<app>/id/<slug>` weiter; `resolveShortId()` entscheidet dort,
 * wohin es geht. Reine Logik, client-sicher (Scanner, Etiketten-Export).
 */

/** Fest, nicht per Env konfigurierbar — ein lokal gedruckter Test-Code ist
 * damit identisch mit einem echten. Lokal aufgelöst wird über den Pfad,
 * siehe `parseShortId()`. */
export const SHORT_ID_BASE_URL = "https://short.oecher-meeples.org";

/** Präfix-Registry — neue Typen hier ergänzen. `meeple` ist registriert,
 * das Routing folgt in #541. */
export const SHORT_ID_KINDS = ["inv", "e", "box", "shelf", "meeple"] as const;
export type ShortIdKind = (typeof SHORT_ID_KINDS)[number];

export type ShortId =
  /** Exemplar per Inventarnummer (`inv-123`). */
  | { kind: "inv"; id: number }
  /** Aufbewahrungseinheit; `id` ist der Teil hinter `OM-E-` in
   * Großbuchstaben (`e-0001` ↔ `OM-E-0001`, #1120) — führende Nullen bleiben
   * erhalten, frei vergebene Codes sind alphanumerisch. `box`/`shelf` sind
   * die alten Etiketten (`OM-BOX-…`/`OM-SHELF-…`), die nur noch als Alias
   * auflösen. */
  | { kind: UnitShortIdKind; id: string }
  | { kind: "meeple"; id: string };

type UnitShortIdKind = "e" | "box" | "shelf";
export type UnitShortId = Extract<ShortId, { kind: UnitShortIdKind }>;

const UNIT_CODE_FAMILY = {
  e: "E",
  box: "BOX",
  shelf: "SHELF",
} as const satisfies Record<UnitShortIdKind, string>;

export function isUnitShortId(shortId: ShortId | null): shortId is UnitShortId {
  return (
    shortId?.kind === "e" ||
    shortId?.kind === "box" ||
    shortId?.kind === "shelf"
  );
}

const SLUG_PATTERN = /^([a-z]+)-(.+)$/i;
const UNIT_ID_PATTERN = /^[A-Z0-9]+$/i;
const UNIT_CODE_PATTERN = /^OM-(E|BOX|SHELF)-([A-Z0-9]+)$/i;

/** `inv-123`, `box-0001` — der Teil hinter `/id/`. */
export function formatShortIdSlug(shortId: ShortId): string {
  return `${shortId.kind}-${shortId.id}`;
}

/** Pfad der Detailseite mit vorausgewähltem Exemplar (#548) — auch das
 * Scanner-Serien-Log verlinkt darauf (Korrektur per Gegenbuchung, #538). */
export function copyDetailPath(boardGameSlug: string, inventoryNumber: number) {
  return `/ludothek/${boardGameSlug}/${formatShortIdSlug({ kind: "inv", id: inventoryNumber })}`;
}

/** Anlegen-Formular für ein gescanntes, noch unbekanntes Einheiten-Etikett
 * (#549) — Ziel des Routers und des Einzel-Scans. */
export function unitCreatePath(shortId: UnitShortId): string {
  return `/admin/einheiten?neu=${formatShortIdSlug(shortId)}`;
}

/** In-App-Pfad des Routers (`/id/[slug]`) — wer einen gescannten Code
 * auflösen will, navigiert hierhin statt die Regeln aus `resolveShortId()`
 * nachzubauen. */
export function shortIdRouterPath(shortId: ShortId): string {
  return `/id/${formatShortIdSlug(shortId)}`;
}

/** Was ein Scan in einem Suchfeld auslöst (#570): Short-ID → Router,
 * `meeple-` → noch nicht unterstützt (#541), alles andere (EAN, Freitext) →
 * Suchtext. */
export type ScannedSearchInput =
  | { kind: "navigate"; href: string }
  | { kind: "unsupported"; shortId: ShortId }
  | { kind: "search"; text: string };

export function classifyScannedSearch(raw: string): ScannedSearchInput {
  const shortId = parseShortId(raw);
  if (!shortId) return { kind: "search", text: raw };
  if (shortId.kind === "meeple") return { kind: "unsupported", shortId };
  return { kind: "navigate", href: shortIdRouterPath(shortId) };
}

export function buildShortIdUrl(shortId: ShortId): string {
  return `${SHORT_ID_BASE_URL}/id/${formatShortIdSlug(shortId)}`;
}

/** Link direkt auf der Short-Domain ohne `/id/` (`…org/inv-42`). */
const BARE_SHORT_URL_PATTERN =
  /^(?:https?:\/\/)?short\.oecher-meeples\.org\/([^/?#]+)\/?(?:[?#].*)?$/i;

/** Scanner werten nur den Teil vor `?` und `#` aus (#1101) — Parameter im
 * Link stören die Erkennung nie. Einzige Ausnahme: der Umlagerungs-Link,
 * siehe `parseUnitMoveLink`. */
export function stripQueryAndHash(raw: string): string {
  return raw.trim().replace(/[?#][\s\S]*$/, "");
}

/** Umlagerungs-Link eines Einheiten-QR-Codes (#1101,
 * `…/scan?modus=uebergeben&ziel=<unitId>`, Host egal) → `unitId`; sonst
 * `null`. Der einzige Link, dessen Parameter ein Scanner auswertet. */
export function parseUnitMoveLink(raw: string): string | null {
  const match = /^(?:https?:\/\/[^/?#]+)?\/scan\/?\?([^#]*)/i.exec(raw.trim());
  if (!match) return null;
  const params = new URLSearchParams(match[1]);
  const unitId = params.get("ziel");
  return params.get("modus") === "uebergeben" && unitId ? unitId : null;
}

/** Nimmt einen reinen Slug oder eine URL. Bei einer URL zählt der
 * Pfadabschnitt nach `/id/` — der Host wird ignoriert, damit eine lokale
 * Umgebung echte Codes auflöst. Ohne `/id/` gilt nur die Short-Domain. */
function extractSlug(raw: string): string | null {
  const value = stripQueryAndHash(raw);
  if (!value.includes("/")) return value || null;

  const match =
    /\/id\/([^/?#]+)/.exec(value) ?? BARE_SHORT_URL_PATTERN.exec(value);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

function isShortIdKind(value: string): value is ShortIdKind {
  return (SHORT_ID_KINDS as readonly string[]).includes(value);
}

/** Slug oder URL → `ShortId`; `null` bei unbekanntem Präfix oder ungültiger
 * ID. Präfixe sind case-insensitive. */
export function parseShortId(raw: string): ShortId | null {
  const slug = extractSlug(raw);
  const match = slug ? SLUG_PATTERN.exec(slug) : null;
  if (!match) return null;

  const kind = match[1].toLowerCase();
  const id = match[2];
  if (!isShortIdKind(kind)) return null;

  switch (kind) {
    case "inv": {
      const inventoryNumber = /^\d+$/.test(id) ? Number(id) : Number.NaN;
      return isValidInventoryNumber(inventoryNumber)
        ? { kind, id: inventoryNumber }
        : null;
    }
    case "e":
    case "box":
    case "shelf":
      return UNIT_ID_PATTERN.test(id) ? { kind, id: id.toUpperCase() } : null;
    case "meeple":
      return /^[A-Za-z0-9_-]+$/.test(id) ? { kind, id } : null;
  }
}

/** Eingabe in ein Textfeld, die eindeutig von einem Etikett stammt (#1076):
 * ein Short-Link oder `inv-<n>`. Andere Slugs ohne Link bleiben Freitext —
 * `box-office` ist ein möglicher Spieltitel. */
export function parseScanEntry(raw: string): ShortId | null {
  const shortId = parseShortId(raw);
  if (!shortId) return null;
  return shortId.kind === "inv" || raw.includes("/") ? shortId : null;
}

/** Kürzt einen gescannten Short-Link auf den Slug (`…org/inv-161` →
 * `inv-161`), alles andere bleibt unverändert (#1076). */
export function shortenScannedText(raw: string): string {
  const shortId = parseScanEntry(raw);
  return shortId ? formatShortIdSlug(shortId) : raw;
}

/** Exemplar-Segment der Detailseiten-URL: Short-ID oder nur die
 * Inventarnummer (`/ludothek/<slug>/3`, #869). */
export function parseCopySlug(copySlug: string): ShortId | null {
  return parseShortId(/^\d+$/.test(copySlug) ? `inv-${copySlug}` : copySlug);
}

/** `e-0001` → `OM-E-0001`, altes `box-0001` → `OM-BOX-0001` (Format aus
 * `lib/inventory/codes.ts`). */
export function unitCodeFromShortId(shortId: UnitShortId): string {
  return `OM-${UNIT_CODE_FAMILY[shortId.kind]}-${shortId.id}`;
}

/** `OM-E-0001` → `e-0001` (alte Codes entsprechend); `null` für frei
 * vergebene Codes ohne Short-ID. */
export function shortIdFromUnitCode(code: string): UnitShortId | null {
  const match = UNIT_CODE_PATTERN.exec(code.trim());
  if (!match) return null;
  const family = match[1].toUpperCase();
  const kind = family === "E" ? "e" : family === "BOX" ? "box" : "shelf";
  return { kind, id: match[2].toUpperCase() };
}
