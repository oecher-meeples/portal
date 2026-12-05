/** Die Exemplare, die gerade in Aufbewahrungseinheiten liegen (#1042). */
import { GameInventoryStatus } from "@prisma/client";
import { prisma } from "@/lib/utils/prisma";
import {
  zustandFromHoldingAndUnit,
  type GameZustand,
} from "@/lib/ludothek/holdings-lookup";

export type UnitGame = {
  copyId: string;
  unitId: string;
  boardGameId: string;
  boardGameSlug: string;
  title: string;
  imageUrl: string | null;
  inventoryNumber: number | null;
  zustand: GameZustand;
  /** Gesetzt, wenn das Exemplar deinventarisiert ist, aber noch dort liegt. */
  deinventorised: { at: Date | null; reason: string | null } | null;
};

/** Alle offenen Aufenthalte in Einheiten, nach Titel sortiert; `unitId`
 * engt auf eine Einheit ein. */
export async function loadUnitGames(unitId?: string): Promise<UnitGame[]> {
  const holdings = await prisma.gameHolding.findMany({
    where: { endedAt: null, unitId: unitId ?? { not: null } },
    orderBy: { gameCopy: { boardGame: { title: "asc" } } },
    select: {
      unitId: true,
      unit: { select: { code: true } },
      gameCopy: {
        select: {
          id: true,
          inventoryNumber: true,
          status: true,
          archivedAt: true,
          archivedReason: true,
          boardGame: {
            select: { id: true, slug: true, title: true, imageUrl: true },
          },
          disputes: { where: { resolvedAt: null }, select: { id: true } },
        },
      },
    },
  });

  return holdings.map(({ unitId, unit, gameCopy }) => ({
    copyId: gameCopy.id,
    unitId: unitId!,
    boardGameId: gameCopy.boardGame.id,
    boardGameSlug: gameCopy.boardGame.slug,
    title: gameCopy.boardGame.title,
    imageUrl: gameCopy.boardGame.imageUrl,
    inventoryNumber: gameCopy.inventoryNumber,
    zustand: zustandFromHoldingAndUnit(
      { vereinsmitgliedId: null },
      unit,
      gameCopy.status,
      null,
      gameCopy.disputes.length > 0,
    ),
    deinventorised:
      gameCopy.status === GameInventoryStatus.DEINVENTARISED
        ? { at: gameCopy.archivedAt, reason: gameCopy.archivedReason }
        : null,
  }));
}
