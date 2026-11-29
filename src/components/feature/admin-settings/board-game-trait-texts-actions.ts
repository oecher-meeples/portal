"use server";

import { revalidatePath } from "next/cache";
import type { BoardGameTrait, BoardGameTraitTone } from "@prisma/client";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { updateBoardGameTraitText as updateBoardGameTraitTextRecord } from "@/lib/ludothek/board-game-trait-texts";

export async function updateBoardGameTraitText(
  trait: BoardGameTrait,
  input: {
    label: string;
    tooltip: string;
    tone: BoardGameTraitTone;
    loanMessage: string;
    detailsMessage: string;
  },
) {
  await requireActionPermission("games:manage");

  await updateBoardGameTraitTextRecord(trait, {
    label: input.label.trim() || null,
    tooltip: input.tooltip.trim() || null,
    tone: input.tone,
    loanMessage: input.loanMessage.trim() || null,
    detailsMessage: input.detailsMessage.trim() || null,
  });

  // Jede Anzeige-Stelle im Ludothek-/Event-Bereich liest den Text live,
  // kein eigener Cache-Key nötig — revalidatePath genügt für die
  // server-gerenderten Seiten.
  revalidatePath("/ludothek");
  revalidatePath("/event-ausleihe");
  revalidatePath("/admin/spiel-traits");
  return { success: true as const };
}
