import { prisma } from "@/lib/utils/prisma";
import { isLoanHolding } from "@/lib/ludothek/holding-settlement";

/** Mein offener Aufenthalt an einem Exemplar, soweit die Aktionen ihn brauchen. */
export type OwnOpenHolding = {
  holdingId: string;
  isUnconfirmed: boolean;
  /** Liegt nur „zur Weitergabe" bei mir, ohne Ausleihe (#852). */
  isPassOnly: boolean;
};

export async function findOwnOpenHoldings(
  gameCopyIds: string[],
  meepleId: string,
): Promise<Map<string, OwnOpenHolding>> {
  const holdings = await prisma.gameHolding.findMany({
    where: {
      gameCopyId: { in: gameCopyIds },
      endedAt: null,
      vereinsmitglied: { meepleId },
    },
    select: {
      id: true,
      gameCopyId: true,
      vereinsmitgliedId: true,
      origin: true,
      confirmedAt: true,
    },
  });
  return new Map(
    holdings.map((holding) => [
      holding.gameCopyId,
      {
        holdingId: holding.id,
        isUnconfirmed: holding.confirmedAt === null,
        isPassOnly: !isLoanHolding(holding),
      },
    ]),
  );
}
