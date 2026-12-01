import { prisma } from "@/lib/utils/prisma";
import { memberDisplayName } from "@/lib/members/member-display-name";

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
    recipientName: memberDisplayName(holding.vereinsmitglied!),
    startedAt: holding.startedAt,
  }));
}
