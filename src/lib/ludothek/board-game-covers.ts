import "server-only";
import {
  BOARD_GAME_COVER_PREFIX,
  coverNameFromSource,
} from "@/lib/ludothek/board-game-cover-source";
import { blobKeyFrom } from "@/lib/utils/blob-access";
import { deleteBlobs } from "@/lib/utils/blob-delete";
import { publicUrlForKey } from "@/lib/utils/blob-url";
import { prisma } from "@/lib/utils/prisma";
import { rehostRemoteImage } from "@/lib/utils/rehost-image";

/**
 * Cover der Titel im eigenen Speicher (#1061). `BoardGame.imageUrl` enthält
 * dann die dauerhafte öffentliche URL. Beide Funktionen werfen nie: Sie laufen
 * nach dem Speichern und dürfen es nicht nachträglich scheitern lassen.
 */

function isOwnCover(url: string) {
  return Boolean(blobKeyFrom(url)?.startsWith(`${BOARD_GAME_COVER_PREFIX}/`));
}

/** Eine fremde Web-Adresse — alles aus unserem Bucket und App-Pfade nicht. */
function isForeignCover(url: string) {
  return /^https?:\/\//i.test(url) && blobKeyFrom(url) === null;
}

export type RehostCoverResult = "stored" | "failed" | "skipped";

/** Zieht das Cover eines Titels in den eigenen Speicher. Scheitert das,
 * bleibt die fremde URL stehen. */
export async function rehostBoardGameCover(
  boardGameId: string,
): Promise<RehostCoverResult> {
  try {
    const game = await prisma.boardGame.findUnique({
      where: { id: boardGameId },
      select: { imageUrl: true },
    });
    const source = game?.imageUrl;
    if (!source || !isForeignCover(source)) return "skipped";

    const key = await rehostRemoteImage(
      source,
      `${BOARD_GAME_COVER_PREFIX}/${coverNameFromSource(source)}`,
    );
    if (!key) return "failed";

    // Nur ersetzen, wenn inzwischen niemand ein anderes Bild gesetzt hat.
    const { count } = await prisma.boardGame.updateMany({
      where: { id: boardGameId, imageUrl: source },
      data: { imageUrl: publicUrlForKey(key) },
    });
    if (count === 0) {
      await deleteBlobs([key]);
      return "skipped";
    }
    return "stored";
  } catch (error) {
    console.warn(`Cover von Titel ${boardGameId} nicht übernommen.`, error);
    return "failed";
  }
}

/**
 * Löscht eigene Cover, auf die kein Titel mehr verweist — nach Ersetzen,
 * Löschen oder Zusammenführen. Kopien ohne BGG-ID (#1069) teilen sich ein
 * Bild, daher die Zählung.
 */
export async function releaseBoardGameCovers(
  urls: (string | null | undefined)[],
): Promise<void> {
  for (const url of new Set(urls)) {
    try {
      if (!url || !isOwnCover(url)) continue;
      const users = await prisma.boardGame.count({ where: { imageUrl: url } });
      if (users === 0) await deleteBlobs([url]);
    } catch (error) {
      // Eine verwaiste Datei ist harmlos, ein Fehler hier nicht den Abbruch wert.
      console.warn(`Altes Cover konnte nicht gelöscht werden: ${url}`, error);
    }
  }
}
