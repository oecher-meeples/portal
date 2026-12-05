"use server";

import { requireActionPermission } from "@/lib/auth/action-guards";
import { BOARD_GAME_COVER_PREFIX } from "@/lib/ludothek/board-game-cover-source";
import { releaseBoardGameCovers } from "@/lib/ludothek/board-game-covers";
import { normaliseBlobPath } from "@/lib/utils/blob-path";
import { createBlobUploadToken } from "@/lib/utils/blob-upload-token";

const MAX_COVER_BYTES = 5 * 1024 * 1024;

/** Upload-Freigabe für ein eigenes Cover (#1070). */
export async function getBoardGameCoverUploadToken(
  pathname: string,
  contentType: string,
) {
  await requireActionPermission("games:manage");

  return createBlobUploadToken({
    pathname: normaliseBlobPath(pathname, BOARD_GAME_COVER_PREFIX),
    contentType,
    allowedContentTypes: ["image/jpeg", "image/png", "image/webp"],
    addRandomSuffix: true,
    maximumSizeInBytes: MAX_COVER_BYTES,
  });
}

/** Verwirft ein hochgeladenes, aber vor dem Speichern wieder ersetztes oder
 * entferntes Cover. Zeigt ein Titel darauf, bleibt es erhalten — gespeicherte
 * Bilder räumt erst das Speichern auf. */
export async function discardBoardGameCover(url: string) {
  await requireActionPermission("games:manage");
  await releaseBoardGameCovers([url]);
}
