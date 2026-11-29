"use server";

import { revalidatePath } from "next/cache";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { toResult } from "@/lib/utils/action-result";
import {
  moveDirectEventGamesToUnsortiert,
  previewDirectEventGamesMove,
} from "@/lib/events/event-unit-relocation";

/** Vorschau für den Bestätigungsdialog „Alle Event-Spiele nach Unsortiert" (#718). */
export async function previewMoveDirectEventGames(eventId: string) {
  await requireActionPermission("event:games");
  return toResult(() => previewDirectEventGamesMove(eventId));
}

export async function moveDirectEventGamesToUnsortiertAction(eventId: string) {
  const actor = await requireActionPermission("event:games");
  return toResult(
    () =>
      moveDirectEventGamesToUnsortiert({
        eventId,
        actorMeepleId: actor.meeple.id,
      }),
    () => {
      revalidatePath("/event-ausleihe");
      revalidatePath("/ludothek");
    },
  );
}
