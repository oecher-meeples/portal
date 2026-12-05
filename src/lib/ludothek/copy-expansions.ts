"use server";

import { revalidatePath } from "next/cache";
import { BoardGameKind } from "@prisma/client";
import { findActionActor } from "@/lib/auth/action-guards";
import {
  BggApiError,
  BggNotFoundError,
  fetchBggExpansions,
  fetchBggGame,
} from "@/lib/bgg/client";
import { isCatalogStub } from "@/lib/ludothek/board-game-stub";
import { findOrCreateBoardGameTitle } from "@/lib/ludothek/board-game-title-lookup";
import { bggDataToTitleInput } from "@/lib/ludothek/board-game-versions";
import { rehostBoardGameCover } from "@/lib/ludothek/board-game-covers";
import { translateBggGameData } from "@/lib/ludothek/board-games-bgg-import";
import { prisma } from "@/lib/utils/prisma";

/**
 * Erweiterungen, die in der Schachtel eines Basisspiel-Exemplars liegen
 * (#1068). Für sie gibt es kein eigenes Exemplar: Nummer, Zustand, Standort
 * und Ausleihe laufen über das Basisspiel.
 */

export type CopyExpansionOption = {
  /** `null`, solange der Titel im Portal fehlt. */
  expansionId: string | null;
  bggId: number | null;
  title: string;
  included: boolean;
};

const TITLE_SELECT = { id: true, title: true, bggId: true } as const;

function bggErrorMessage(error: unknown): string {
  if (error instanceof BggApiError || error instanceof BggNotFoundError) {
    return "BoardGameGeek ist gerade nicht erreichbar.";
  }
  throw error;
}

/** Zur Auswahl: alles, was BGG zum Basisspiel kennt, dazu die im Portal
 * zugeordneten und die schon enthaltenen Erweiterungen. */
export async function loadCopyExpansionOptions(copyId: string) {
  if (!(await findActionActor("games:manage"))) {
    return { error: "Keine Berechtigung." };
  }
  const copy = await prisma.gameCopy.findUnique({
    where: { id: copyId },
    select: {
      boardGame: {
        select: {
          bggId: true,
          kind: true,
          baseGameCollections: {
            select: { expansion: { select: TITLE_SELECT } },
          },
        },
      },
      includedExpansions: { select: { boardGame: { select: TITLE_SELECT } } },
    },
  });
  if (!copy) return { error: "Exemplar wurde nicht gefunden." };
  const { boardGame } = copy;
  if (boardGame.kind === BoardGameKind.BOARDGAME_EXPANSION) {
    return { success: true as const, options: [], bggError: null };
  }

  let bggError: string | null = null;
  let onBgg: { bggId: number; name: string }[] = [];
  if (boardGame.bggId) {
    try {
      onBgg = await fetchBggExpansions(boardGame.bggId);
    } catch (error) {
      bggError = bggErrorMessage(error);
    }
  }

  const included = copy.includedExpansions.map((row) => row.boardGame);
  const known = [
    ...included,
    ...boardGame.baseGameCollections.map((row) => row.expansion),
    ...(onBgg.length > 0
      ? await prisma.boardGame.findMany({
          where: { bggId: { in: onBgg.map((link) => link.bggId) } },
          select: TITLE_SELECT,
        })
      : []),
  ];
  const includedIds = new Set(included.map((title) => title.id));
  const options = new Map<string, CopyExpansionOption>();
  for (const { id, title, bggId } of known) {
    options.set(id, {
      expansionId: id,
      bggId,
      title,
      included: includedIds.has(id),
    });
  }
  const knownBggIds = new Set(known.map((title) => title.bggId));
  for (const { bggId, name } of onBgg) {
    if (knownBggIds.has(bggId)) continue;
    options.set(`bgg:${bggId}`, {
      expansionId: null,
      bggId,
      title: name,
      included: false,
    });
  }

  return {
    success: true as const,
    options: [...options.values()].sort((a, b) =>
      a.title.localeCompare(b.title, "de"),
    ),
    bggError,
  };
}

/** Der Erweiterungstitel; fehlt er (oder ist er nur ein Stub), wird er mit
 * BGG-Daten angelegt. */
async function ensureExpansionTitle({
  expansionId,
  bggId,
}: Pick<CopyExpansionOption, "expansionId" | "bggId">) {
  const where = expansionId ? { id: expansionId } : bggId ? { bggId } : null;
  if (!where) return null;
  const existing = await prisma.boardGame.findUnique({ where });
  if (existing && !isCatalogStub(existing)) return existing;
  const sourceId = existing?.bggId ?? bggId;
  if (!sourceId) return existing;

  const { data } = await translateBggGameData(await fetchBggGame(sourceId));
  const created = await findOrCreateBoardGameTitle({
    ...bggDataToTitleInput(sourceId, data),
    kind: BoardGameKind.BOARDGAME_EXPANSION,
  });
  await rehostBoardGameCover(created.id);
  return created;
}

/** Schaltet eine Erweiterung für ein Basisspiel-Exemplar ein oder aus. */
export async function setCopyExpansion(
  copyId: string,
  option: Pick<CopyExpansionOption, "expansionId" | "bggId">,
  included: boolean,
) {
  if (!(await findActionActor("games:manage"))) {
    return { error: "Keine Berechtigung." };
  }
  const copy = await prisma.gameCopy.findUnique({
    where: { id: copyId },
    select: {
      boardGameId: true,
      boardGame: { select: { slug: true, kind: true } },
    },
  });
  if (!copy) return { error: "Exemplar wurde nicht gefunden." };
  if (copy.boardGame.kind === BoardGameKind.BOARDGAME_EXPANSION) {
    return { error: "Nur Basisspiele können Erweiterungen enthalten." };
  }

  let expansionSlug: string | null = null;
  if (!included) {
    if (!option.expansionId) return { success: true as const };
    await prisma.gameCopyExpansion.deleteMany({
      where: { gameCopyId: copyId, boardGameId: option.expansionId },
    });
  } else {
    let expansion;
    try {
      expansion = await ensureExpansionTitle(option);
    } catch (error) {
      return { error: bggErrorMessage(error) };
    }
    if (!expansion) return { error: "Erweiterung wurde nicht gefunden." };
    if (expansion.id === copy.boardGameId) {
      return { error: "Ein Spiel kann nicht seine eigene Erweiterung sein." };
    }
    expansionSlug = expansion.slug;
    const pair = { baseGameId: copy.boardGameId, expansionId: expansion.id };
    const link = { gameCopyId: copyId, boardGameId: expansion.id };
    await prisma.$transaction(async (tx) => {
      await tx.gameCollection.upsert({
        where: { baseGameId_expansionId: pair },
        update: {},
        create: pair,
      });
      await tx.boardGame.updateMany({
        where: { id: pair.expansionId },
        data: { kind: BoardGameKind.BOARDGAME_EXPANSION },
      });
      await tx.gameCopyExpansion.upsert({
        where: { gameCopyId_boardGameId: link },
        update: {},
        create: link,
      });
    });
  }

  revalidatePath("/ludothek");
  revalidatePath(`/ludothek/${copy.boardGame.slug}`);
  if (expansionSlug) revalidatePath(`/ludothek/${expansionSlug}`);
  return { success: true as const };
}
