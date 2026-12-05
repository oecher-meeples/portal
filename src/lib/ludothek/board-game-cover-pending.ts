import "server-only";
import type { Prisma } from "@prisma/client";
import { BOARD_GAME_COVER_PREFIX } from "@/lib/ludothek/board-game-cover-source";
import { publicUrlForKey } from "@/lib/utils/blob-url";
import { prisma } from "@/lib/utils/prisma";

/** Titel, deren Cover noch auf eine fremde Adresse zeigt (#1061). */
export function foreignCoverWhere(): Prisma.BoardGameWhereInput {
  return {
    imageUrl: { startsWith: "http" },
    NOT: {
      imageUrl: { startsWith: publicUrlForKey(`${BOARD_GAME_COVER_PREFIX}/`) },
    },
  };
}

export function countForeignBoardGameCovers() {
  return prisma.boardGame.count({ where: foreignCoverWhere() });
}
