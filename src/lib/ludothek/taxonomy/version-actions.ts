"use server";

import { findActionActor } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import {
  EDITION_OPTION_SELECT,
  toEditionOption,
  type EditionOption,
} from "@/lib/ludothek/taxonomy/edition-options";
import { fetchBggGame, type BggVersion } from "@/lib/bgg/client";

export type { EditionOption };

/** Die bereits gespeicherten Editionen eines Titels — Auswahl im Exemplar-
 * Dialog. Nur für `games:manage`, weil dort Editionen zugewiesen werden. */
export async function getBoardGameEditions(
  boardGameId: string,
): Promise<EditionOption[]> {
  const user = (await findActionActor("games:manage"))?.user;
  if (!user) return [];

  const versions = await prisma.boardGameVersion.findMany({
    where: { boardGameId },
    orderBy: { createdAt: "asc" },
    select: EDITION_OPTION_SELECT,
  });

  return versions.map(toEditionOption);
}

export type UnsavedBggVersionsResult = {
  /** Trennt „es gibt keine“ von „BGG antwortet nicht“ (#1023). */
  status: "ok" | "no-bgg-id" | "error";
  versions: BggVersion[];
};

/** BGG-Versionen eines Titels, die noch nicht als Version gespeichert sind —
 * im Exemplar-Dialog direkt auswählbar. Ohne BGG-ID oder bei einem
 * BGG-Fehler leer: die Auswahl gespeicherter oder manueller Versionen bleibt
 * davon unberührt. */
export async function getUnsavedBggVersions(
  boardGameId: string,
): Promise<UnsavedBggVersionsResult> {
  const user = (await findActionActor("games:manage"))?.user;
  if (!user) return { status: "error", versions: [] };

  const game = await prisma.boardGame.findUnique({
    where: { id: boardGameId },
    select: { bggId: true, versions: { select: { bggVersionId: true } } },
  });
  if (!game?.bggId) return { status: "no-bgg-id", versions: [] };

  const saved = new Set(game.versions.map((v) => v.bggVersionId));
  try {
    const data = await fetchBggGame(game.bggId);
    return {
      status: "ok",
      versions: data.versions.filter(
        (v) => v.bggVersionId === null || !saved.has(v.bggVersionId),
      ),
    };
  } catch {
    return { status: "error", versions: [] };
  }
}
