"use server";

import { revalidatePath } from "next/cache";
import { actionPermissionDenied } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import { toResult } from "@/lib/utils/action-result";
import { releaseBoardGameCovers } from "@/lib/ludothek/board-game-covers";
import type { MergeFieldChoices } from "@/lib/ludothek/board-game-merge-plan";
import {
  buildBoardGameMergePreview,
  mergeBoardGamesTx,
} from "@/lib/ludothek/board-game-merge-core";

export type {
  BoardGameMergePreview,
  MergeParty,
} from "@/lib/ludothek/board-game-merge-core";

/** Was beim Zusammenführen passiert — für den Dialog (#892), ändert nichts. */
export async function previewBoardGameMerge(openedId: string, otherId: string) {
  const forbidden = await actionPermissionDenied("games:manage");
  if (forbidden) return forbidden;

  return toResult(() => buildBoardGameMergePreview(prisma, openedId, otherId));
}

/**
 * Führt zwei Titel zusammen (#891): Alle Verweise zeigen danach auf den
 * verbleibenden Titel (Regel siehe `pickSurvivor`), der andere wird gelöscht.
 * Zwei abweichende Feldwerte brauchen eine Wahl in `choices`. Alles läuft in
 * einer Transaktion; bei einem Fehler bleibt nichts verändert.
 */
export async function mergeBoardGames(
  openedId: string,
  otherId: string,
  choices: MergeFieldChoices,
  expectedVersion: string,
) {
  const forbidden = await actionPermissionDenied("games:manage");
  if (forbidden) return forbidden;

  return toResult(
    async () => {
      const { previousCovers, ...slugs } = await prisma.$transaction((tx) =>
        mergeBoardGamesTx(tx, openedId, otherId, choices, expectedVersion),
      );
      await releaseBoardGameCovers(previousCovers);
      return slugs;
    },
    ({ survivorSlug, droppedSlug }) => {
      revalidatePath("/ludothek");
      revalidatePath(`/ludothek/${survivorSlug}`);
      revalidatePath(`/ludothek/${droppedSlug}`);
      revalidatePath("/admin/bestand");
    },
  );
}

/** Alle Titel für die Auswahl „Zusammenführen mit …“ (#892). Der Slug macht
 * gleichnamige Dubletten unterscheidbar — genau die sucht man hier. */
export async function listMergeTitleOptions(exceptId: string) {
  const forbidden = await actionPermissionDenied("games:manage");
  if (forbidden) return forbidden;

  const titles = await prisma.boardGame.findMany({
    where: { id: { not: exceptId } },
    select: { id: true, title: true, secondaryTitle: true, slug: true },
    orderBy: { title: "asc" },
  });
  return {
    success: true as const,
    options: titles.map((title) => ({
      id: title.id,
      label: `${title.title}${title.secondaryTitle ? ` / ${title.secondaryTitle}` : ""} (${title.slug})`,
    })),
  };
}
