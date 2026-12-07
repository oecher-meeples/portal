import { prisma } from "@/lib/utils/prisma";
import { isCurrentUnitCode } from "@/lib/inventory/codes";
import { findUnitIdByCode } from "@/lib/ludothek/unit-code-lookup";
import {
  copyDetailPath,
  formatShortIdSlug,
  parseShortId,
  shortIdFromUnitCode,
  unitCodeFromShortId,
  unitCreatePath,
  type ShortId,
  type UnitShortId,
} from "@/lib/short-id/short-id";

export type ShortIdViewer = {
  /** `games:manage` in der aktuellen Ansicht — darf Unbekanntes anlegen. */
  canManageGames: boolean;
};

export type ShortIdResolution =
  { kind: "redirect"; href: string } | { kind: "not-found" };

const NOT_FOUND: ShortIdResolution = { kind: "not-found" };

function redirectTo(href: string): ShortIdResolution {
  return { kind: "redirect", href };
}

/** Exemplar per Inventarnummer samt Titel-Slug — für den Router und die
 * Detailseite mit Vorauswahl (`/ludothek/[slug]/[copySlug]`, #548). */
export async function findCopyByInventoryNumber(inventoryNumber: number) {
  const copy = await prisma.gameCopy.findUnique({
    where: { inventoryNumber },
    select: { id: true, boardGame: { select: { slug: true } } },
  });
  return copy ? { id: copy.id, boardGameSlug: copy.boardGame.slug } : null;
}

/** Exemplar: bekannt → Detailseite mit Vorauswahl; unbekannt → Anlegen
 * (mit Recht) oder Ludothek-Suche nach der Nummer (ohne). Ein
 * deinventarisiertes Exemplar gilt als bekannt — seine Nummer ist vergeben,
 * ein „Neu anlegen" würde an der Eindeutigkeit scheitern. */
async function resolveInventoryNumber(
  shortId: Extract<ShortId, { kind: "inv" }>,
  viewer: ShortIdViewer,
): Promise<ShortIdResolution> {
  const copy = await findCopyByInventoryNumber(shortId.id);
  if (copy) return redirectTo(copyDetailPath(copy.boardGameSlug, shortId.id));
  return redirectTo(
    viewer.canManageGames
      ? `/ludothek?neu=${formatShortIdSlug(shortId)}`
      : `/ludothek?q=${shortId.id}`,
  );
}

/** Einheit: bekannt (Code oder Alias, #1120) → Ludothek nach Einheit
 * gefiltert (für alle, auch Gäste), immer mit dem aktuellen Code; unbekannt
 * → Anlegen (mit Recht, nur für `e-…`) oder 404 — die Ludothek-Suche findet
 * keine Einheiten-Codes, ein Such-Fallback brächte nichts. Eine ausgemusterte
 * Einheit (`retiredAt`) gilt als bekannt: ihr Code wird nie wiederverwendet. */
async function resolveUnit(
  shortId: UnitShortId,
  viewer: ShortIdViewer,
): Promise<ShortIdResolution> {
  const code = unitCodeFromShortId(shortId);
  const unitId = await findUnitIdByCode(code);
  const unit = unitId
    ? await prisma.storageUnit.findUnique({
        where: { id: unitId },
        select: { code: true },
      })
    : null;
  if (unit) {
    const current = shortIdFromUnitCode(unit.code) ?? shortId;
    return redirectTo(`/ludothek?einheit=${formatShortIdSlug(current)}`);
  }
  return viewer.canManageGames && isCurrentUnitCode(code)
    ? redirectTo(unitCreatePath(shortId))
    : NOT_FOUND;
}

/**
 * Ziel des Routers `/id/[slug]` (#544/#545) — Slug oder vollständige URL
 * rein, Redirect-Ziel oder „nicht gefunden" raus. Funktioniert ohne Login:
 * die Codes kleben auf Spielekartons, die Event-Gäste scannen.
 */
export async function resolveShortId(
  raw: string,
  viewer: ShortIdViewer,
): Promise<ShortIdResolution> {
  const shortId = parseShortId(raw);
  if (!shortId) return NOT_FOUND;

  switch (shortId.kind) {
    case "inv":
      return resolveInventoryNumber(shortId, viewer);
    case "e":
    case "box":
    case "shelf":
      return resolveUnit(shortId, viewer);
    case "meeple":
      // Routing folgt in #541.
      return NOT_FOUND;
  }
}
