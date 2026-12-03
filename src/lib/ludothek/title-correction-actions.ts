"use server";

import { revalidatePath } from "next/cache";
import { actionPermissionDenied } from "@/lib/auth/action-guards";
import { parseBggId } from "@/lib/ludothek/bgg-id";
import {
  addBoardGameEans,
  normaliseAndValidateEans,
} from "@/lib/ludothek/board-game-eans";
import { findTitleConflicts } from "@/lib/ludothek/title-conflicts";
import { parseShortId } from "@/lib/short-id/short-id";
import { toResult } from "@/lib/utils/action-result";
import { prisma } from "@/lib/utils/prisma";

/* Feldweises Speichern der Seite „Korrekturen“ (#1011). Eine Kollision bei
 * EAN oder BGG-ID wird nie automatisch aufgelöst: der strittige Wert bleibt
 * ungespeichert und kommt als `conflicts` zurück. */

async function revalidateTitle(boardGameId: string) {
  const game = await prisma.boardGame.findUnique({
    where: { id: boardGameId },
    select: { slug: true },
  });
  revalidatePath("/admin/bestand/korrekturen");
  revalidatePath("/admin/bestand");
  revalidatePath("/ludothek");
  if (game) revalidatePath(`/ludothek/${game.slug}`);
}

export async function changeTitleEans(
  boardGameId: string,
  change: { add?: string[]; remove?: string[] },
) {
  const forbidden = await actionPermissionDenied("games:manage");
  if (forbidden) return forbidden;

  const { eans: add, invalid } = normaliseAndValidateEans(change.add);
  if (invalid.length > 0) {
    return {
      error: `Die EAN ${invalid[0]} ist ungültig. Bitte die Prüfziffer kontrollieren.`,
    };
  }
  const remove = change.remove ?? [];

  const result = await toResult(
    async () => {
      const present = await prisma.boardGameEan.findMany({
        where: { boardGameId, ean: { in: add } },
        select: { ean: true },
      });
      const alreadyPresent = present.map((row) => row.ean);
      const conflicts = await findTitleConflicts(boardGameId, { eans: add });
      const added = add.filter(
        (ean) =>
          !alreadyPresent.includes(ean) &&
          !conflicts.some((conflict) => conflict.value === ean),
      );
      await prisma.$transaction(async (tx) => {
        if (remove.length > 0) {
          await tx.boardGameEan.deleteMany({
            where: { boardGameId, ean: { in: remove } },
          });
        }
        await addBoardGameEans(tx, boardGameId, added);
      });
      return { added, alreadyPresent, conflicts };
    },
    () => revalidateTitle(boardGameId),
  );
  return result.success
    ? { success: true as const, ...result.value }
    : { error: result.error };
}

/** Leer entfernt die BGG-ID. Es werden keine Stammdaten neu von BGG geladen. */
export async function saveTitleBggId(boardGameId: string, raw: string) {
  const forbidden = await actionPermissionDenied("games:manage");
  if (forbidden) return forbidden;

  const bggId = raw.trim() ? parseBggId(raw) : null;
  if (raw.trim() && bggId === null) {
    return { error: "Die BGG-ID muss eine positive ganze Zahl sein." };
  }

  const conflicts = await findTitleConflicts(boardGameId, { bggId, eans: [] });
  if (conflicts.length > 0) return { success: true as const, conflicts };

  const result = await toResult(
    () =>
      prisma.boardGame.update({ where: { id: boardGameId }, data: { bggId } }),
    () => revalidateTitle(boardGameId),
  );
  return result.success
    ? { success: true as const, conflicts }
    : { error: result.error };
}

/** Erster Schritt des EAN-Serienscans: der QR-Code bestimmt Exemplar und Titel. */
export async function resolveCopyForEanScan(raw: string) {
  const forbidden = await actionPermissionDenied("games:manage");
  if (forbidden) return forbidden;

  const shortId = parseShortId(raw);
  if (shortId?.kind !== "inv") {
    return { error: "Das ist kein QR-Code eines Exemplars." };
  }
  const copy = await prisma.gameCopy.findUnique({
    where: { inventoryNumber: shortId.id },
    select: { boardGame: { select: { id: true, title: true } } },
  });
  if (!copy) {
    return { error: `Kein Exemplar mit Inventarnummer ${shortId.id}.` };
  }
  return {
    success: true as const,
    copy: {
      inventoryNumber: shortId.id,
      boardGameId: copy.boardGame.id,
      title: copy.boardGame.title,
    },
  };
}
