import { prisma } from "@/lib/utils/prisma";

/** Meine noch unbestätigten Aufenthalte je Exemplar — für „Bestätigen" unter
 * „Standort/Kontakt" (#852). */
export async function findOwnUnconfirmedHoldings(
  gameCopyIds: string[],
  meepleId: string,
): Promise<Map<string, string>> {
  const holdings = await prisma.gameHolding.findMany({
    where: {
      gameCopyId: { in: gameCopyIds },
      endedAt: null,
      confirmedAt: null,
      vereinsmitglied: { meepleId },
    },
    select: { id: true, gameCopyId: true },
  });
  return new Map(holdings.map((holding) => [holding.gameCopyId, holding.id]));
}
