import {
  parseShortId,
  parseUnitMoveLink,
  stripQueryAndHash,
  unitCodeFromShortId,
  type ShortId,
} from "@/lib/short-id/short-id";

/** Einheitliches Präfix aller Einheiten-Codes (#1120) — die Art steht nicht
 * mehr im Code. Alte `OM-BOX-`/`OM-SHELF-`-Codes leben als Alias weiter. */
export const UNIT_CODE_PREFIX = "OM-E-";

/** The fixed unit for games whose physical location has never been recorded. */
export const UNSORTIERT_CODE = "OM-E-0000";

const CODE_PATTERN = /^OM-E-(\d+)$/;

/**
 * Next free code, filling gaps left by retired units instead of only ever
 * appending. `existingCodes` should contain every code ever assigned —
 * including retired units and aliases: codes are never reused.
 */
export function nextUnitCode(existingCodes: string[]) {
  const usedNumbers = new Set(
    existingCodes
      .map((code) => CODE_PATTERN.exec(code)?.[1])
      .filter((n): n is string => n !== undefined)
      .map(Number),
  );

  let next = 1;
  while (usedNumbers.has(next)) {
    next += 1;
  }

  return `${UNIT_CODE_PREFIX}${String(next).padStart(4, "0")}`;
}

/** Ein aktueller `OM-E-`-Code — nur solche legen beim Scannen eine neue
 * Einheit an (#549); alte Präfixe lösen nur noch als Alias auf (#1120). */
export function isCurrentUnitCode(code: string): boolean {
  return /^OM-E-[A-Z0-9]+$/i.test(code.trim());
}

const CODE_FAMILY_PATTERN = /^(?:OM-)?(E|BOX|SHELF)-(.*)$/i;

function splitUnitCode(text: string) {
  const value = text.trim().toUpperCase();
  const match = CODE_FAMILY_PATTERN.exec(value);
  return match
    ? { family: match[1], rest: match[2] }
    : { family: null, rest: value };
}

/**
 * Passt eine Sucheingabe auf einen Einheiten-Code (#1120)? Das Präfix ist
 * optional: `0001`, `e-0001` und `OM-E-0001` finden `OM-E-0001`. Ein
 * angegebenes Präfix muss passen (`box-0001` findet nur `OM-BOX-0001`).
 * Zahlen vergleichen auch ohne führende Nullen (`1` findet `OM-E-0001`).
 */
export function matchesUnitCode(query: string, code: string): boolean {
  const wanted = splitUnitCode(query);
  if (!wanted.rest) return false;
  const actual = splitUnitCode(code);
  if (wanted.family && wanted.family !== actual.family) return false;
  if (actual.rest.startsWith(wanted.rest)) return true;
  return (
    /^\d+$/.test(wanted.rest) &&
    /^\d+$/.test(actual.rest) &&
    Number(wanted.rest) === Number(actual.rest)
  );
}

/** Prefix for a Meeple's personal QR-Code (#465) — statisch an die
 * Meeple-Id gebunden, keine Rotation/kein Ablauf (bewusste Entscheidung,
 * siehe Issue). Eigene Familie neben `OM-E-`. */
export const MEEPLE_CODE_PREFIX = "OM-MEEPLE-";

/** Builds the QR content for a Meeple's personal code (#465). */
export function buildMeepleCode(meepleId: string): string {
  return `${MEEPLE_CODE_PREFIX}${meepleId}`;
}

export type ScannedCode =
  /** Exemplar-Etikett (`…/id/inv-<n>`, #547) — identifiziert genau ein
   * Exemplar, anders als die titelbezogene EAN. */
  | { kind: "copy"; inventoryNumber: number }
  | { kind: "unit"; value: string }
  /** Umlagerungs-Link eines Einheiten-QR-Codes (#1101): Einheit per Id. */
  | { kind: "unit-id"; unitId: string }
  | { kind: "ean"; value: string }
  | { kind: "meeple"; value: string }
  | { kind: "unknown"; value: string };

function fromShortId(shortId: ShortId): ScannedCode {
  switch (shortId.kind) {
    case "inv":
      return { kind: "copy", inventoryNumber: shortId.id };
    case "e":
    case "box":
    case "shelf":
      return { kind: "unit", value: unitCodeFromShortId(shortId) };
    case "meeple":
      return { kind: "meeple", value: shortId.id };
  }
}

/** Distinguishes a QR short ID (`…/id/inv-123`, `…/id/e-0001`, Epic #542 —
 * any host, so a local build resolves real labels), a typed unit code as
 * printed under its QR (`OM-E-0001`, alte `OM-BOX-…`/`OM-SHELF-…`), a Meeple's personal QR-Code
 * (`OM-MEEPLE-<id>`, #465, until #541) and an EAN-8/13 barcode. */
export function parseScannedCode(raw: string): ScannedCode {
  const moveTarget = parseUnitMoveLink(raw);
  if (moveTarget) return { kind: "unit-id", unitId: moveTarget };

  const value = stripQueryAndHash(raw);

  const shortId = parseShortId(value);
  if (shortId) return fromShortId(shortId);

  if (/^OM-(E|BOX|SHELF)-[A-Z0-9]+$/i.test(value)) {
    return { kind: "unit", value: value.toUpperCase() };
  }

  if (value.startsWith(MEEPLE_CODE_PREFIX)) {
    return { kind: "meeple", value: value.slice(MEEPLE_CODE_PREFIX.length) };
  }

  const digitsOnly = value.replace(/[\s-]/g, "");
  if (/^\d{8}$/.test(digitsOnly) || /^\d{13}$/.test(digitsOnly)) {
    return { kind: "ean", value: digitsOnly };
  }

  return { kind: "unknown", value };
}

/** Typed or scanned unit input → stored unit code: a short-ID label resolves
 * to its code (`…/id/e-0001` → `OM-E-0001`), eine reine Nummer bekommt das
 * Präfix (`0001`/`1` → `OM-E-0001`, #1120), anything else is taken as a
 * (possibly freely chosen) code in upper case. */
export function normalizeUnitCode(raw: string): string {
  const parsed = parseScannedCode(raw);
  if (parsed.kind === "unit") return parsed.value;
  const value = raw.trim().toUpperCase();
  return /^\d{1,4}$/.test(value)
    ? `${UNIT_CODE_PREFIX}${value.padStart(4, "0")}`
    : value;
}
