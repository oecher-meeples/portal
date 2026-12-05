"use server";

import { revalidatePath } from "next/cache";
import { findActionActor } from "@/lib/auth/action-guards";
import { foreignCoverWhere } from "@/lib/ludothek/board-game-cover-pending";
import { rehostBoardGameCover } from "@/lib/ludothek/board-game-covers";
import { prisma } from "@/lib/utils/prisma";

/** Klein genug, damit ein Aufruf auch bei langsamen Quellen durchläuft. */
const BATCH_SIZE = 10;

/**
 * Einmaliger Nachlauf (#1061): zieht die nächsten Cover mit fremder Adresse
 * in den eigenen Speicher. `nextCursor` fortlaufend übergeben, bis er `null`
 * ist — so wird jeder Titel genau einmal versucht, auch wenn er scheitert.
 */
export async function rehostBoardGameCoverBatch(cursor: string | null) {
  if (!(await findActionActor("games:manage"))) {
    return { error: "Keine Berechtigung." };
  }

  const titles = await prisma.boardGame.findMany({
    where: {
      ...foreignCoverWhere(),
      ...(cursor ? { id: { gt: cursor } } : {}),
    },
    select: { id: true },
    orderBy: { id: "asc" },
    take: BATCH_SIZE,
  });

  let stored = 0;
  let failed = 0;
  for (const { id } of titles) {
    const result = await rehostBoardGameCover(id);
    if (result === "stored") stored += 1;
    if (result === "failed") failed += 1;
  }

  const nextCursor =
    titles.length === BATCH_SIZE ? titles[titles.length - 1].id : null;
  if (nextCursor === null) {
    revalidatePath("/ludothek");
    revalidatePath("/admin/bestand");
  }
  return { success: true as const, stored, failed, nextCursor };
}
