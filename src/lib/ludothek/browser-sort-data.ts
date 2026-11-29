import { prisma } from "@/lib/utils/prisma";
import {
  pickNewestCopy,
  type LudothekSortData,
  type LudothekSortKey,
} from "@/lib/ludothek/browser-sort";

/** Sortier-Input je Titel (#711). Bewusst **nicht** Teil von `LudothekGame`:
 * `acquiredOn` ist laut CONTEXT.md nur für `games:manage` sichtbar — hier
 * dient es ausschließlich der Reihenfolge und verlässt den Server nie. Nur
 * "Neu", "Beliebt" und "Hot" brauchen Daten über die Spielzeile hinaus. */
export async function loadLudothekSortData(
  key: LudothekSortKey,
  boardGameIds: string[],
): Promise<Map<string, LudothekSortData>> {
  const result = new Map<string, LudothekSortData>();
  if (boardGameIds.length === 0) return result;
  if (key !== "new" && key !== "popular" && key !== "hot") return result;

  const titles = await prisma.boardGame.findMany({
    where: { id: { in: boardGameIds } },
    select: {
      id: true,
      loanCount: true,
      lastLoanedAt: true,
      copies:
        key === "new"
          ? { select: { acquiredOn: true, inventoryNumber: true } }
          : false,
    },
  });

  for (const title of titles) {
    const newest = "copies" in title ? pickNewestCopy(title.copies) : undefined;
    result.set(title.id, {
      newestAcquiredOn: newest?.acquiredOn ?? null,
      newestInventoryNumber: newest?.inventoryNumber ?? null,
      loanCount: title.loanCount,
      lastLoanedAt: title.lastLoanedAt,
    });
  }
  return result;
}
