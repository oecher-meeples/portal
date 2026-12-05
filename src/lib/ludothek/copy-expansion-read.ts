import "server-only";
import type { GameZustand } from "@/lib/ludothek/holdings-lookup";
import { buildLudothekGames } from "@/lib/ludothek/query";

/** Ein Basisspiel-Exemplar, in dessen Schachtel eine Erweiterung liegt. */
export type IncludingCopy = {
  copyId: string;
  inventoryNumber: number | null;
  baseTitle: string;
  baseSlug: string;
  /** Die Verfügbarkeit der Erweiterung folgt dem Basisexemplar (#1068). */
  zustand: GameZustand;
};

export async function findCopiesIncluding(
  boardGameId: string,
): Promise<IncludingCopy[]> {
  const copies = await buildLudothekGames({
    where: { includedExpansions: { some: { boardGameId } } },
  });
  return copies.map((copy) => ({
    copyId: copy.id,
    inventoryNumber: copy.inventoryNumber,
    baseTitle: copy.title,
    baseSlug: copy.boardGameSlug,
    zustand: copy.zustand,
  }));
}
