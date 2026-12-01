import { prisma } from "@/lib/utils/prisma";
import { holderName } from "@/lib/ludothek/holder-name";

export type UnconfirmedHoldingRow = {
  id: string;
  boardGameSlug: string;
  gameTitle: string;
  recipientName: string;
  startedAt: Date;
};

/** Beide Arten (#852): Weitergaben mit und ohne Ausleihe. */
const UNCONFIRMED_ORIGINS = ["LOAN", "HANDOVER", "RETURN"] as const;

/** Für die StatTile auf `/admin/bestand` (analog `countActiveMeepleHoldings()`). */
export async function countUnconfirmedHoldings(): Promise<number> {
  return prisma.gameHolding.count({
    where: {
      endedAt: null,
      confirmedAt: null,
      origin: { in: [...UNCONFIRMED_ORIGINS] },
      vereinsmitgliedId: { not: null },
    },
  });
}

/** Beginn der ältesten offenen Übergabe — für die Dringlichkeit (#858). */
export async function findOldestUnconfirmedStart(): Promise<Date | null> {
  const oldest = await prisma.gameHolding.aggregate({
    where: UNCONFIRMED_WHERE,
    _min: { startedAt: true },
  });
  return oldest._min.startedAt;
}

/**
 * Offene, unbestätigte Übergaben für die Spielewart-Antrags-Queue auf
 * `/admin/bestand/unbestaetigt` (#290, seit #852 beide Arten).
 */
export async function getUnconfirmedHoldingsQueue(): Promise<
  UnconfirmedHoldingRow[]
> {
  const holdings = await prisma.gameHolding.findMany({
    where: {
      endedAt: null,
      confirmedAt: null,
      origin: { in: [...UNCONFIRMED_ORIGINS] },
      vereinsmitgliedId: { not: null },
    },
    orderBy: { startedAt: "asc" },
    include: {
      gameCopy: {
        select: { boardGame: { select: { slug: true, title: true } } },
      },
      vereinsmitglied: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
          memberNumber: true,
          meeple: { select: { displayName: true } },
        },
      },
    },
  });

  return holdings.map((holding) => ({
    id: holding.id,
    boardGameSlug: holding.gameCopy.boardGame.slug,
    gameTitle: holding.gameCopy.boardGame.title,
    // Queue des Spielewarts (`games:manage`): echte Namen (#854).
    recipientName: holderName(holding.vereinsmitglied!, true),
    startedAt: holding.startedAt,
  }));
}
