"use server";

import { revalidatePath } from "next/cache";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import type { GameIssueKind } from "@/lib/ludothek/game-issue";
import {
  confirmGameCopyCheck,
  reportGameCopyDefect,
} from "@/lib/ludothek/game-copy-checks";

/**
 * Prüfbogen (Scanner-Modus „Kontrollieren" und Dialog „Kontrolle eintragen")
 * — jedes Meeple mit `ludothek:borrow` (#850). Jede Kontrolle wird mit dem
 * kontrollierenden Meeple protokolliert (#599).
 */
async function revalidateCopy(gameCopyId: string) {
  revalidatePath("/ludothek");
  revalidatePath("/admin/bestand");
  const copy = await prisma.gameCopy.findUnique({
    where: { id: gameCopyId },
    select: { boardGame: { select: { slug: true } } },
  });
  if (copy) revalidatePath(`/ludothek/${copy.boardGame.slug}`);
}

export async function confirmGameCondition(
  gameCopyId: string,
  condition: string,
  fullyChecked: boolean,
) {
  const actor = await requireActionPermission("ludothek:borrow");

  const result = await confirmGameCopyCheck(
    gameCopyId,
    actor.meeple.id,
    condition,
    fullyChecked,
  );
  await revalidateCopy(gameCopyId);
  return result;
}

export async function reportGameDefect(
  gameCopyId: string,
  kind: GameIssueKind,
  note: string,
  fullyChecked: boolean,
) {
  const actor = await requireActionPermission("ludothek:borrow");

  const result = await reportGameCopyDefect(
    gameCopyId,
    actor.meeple.id,
    kind,
    note,
    fullyChecked,
  );
  await revalidateCopy(gameCopyId);
  return result;
}
