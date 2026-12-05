"use server";

import { revalidatePath } from "next/cache";
import { findActionActor } from "@/lib/auth/action-guards";
import { actionErrorMessage, UserFacingError } from "@/lib/utils/action-result";
import { prisma } from "@/lib/utils/prisma";

/**
 * Inventarnummern zweier Exemplare tauschen (#1064) — Korrektur falsch
 * beklebter Schachteln. Nur die Nummern wechseln; alles andere bleibt beim
 * Exemplar. Die Kurzlinks `inv-<Nr>` werden über die Nummer aufgelöst und
 * folgen damit von selbst.
 */

export type SwapCopy = {
  id: string;
  boardGameId: string;
  title: string;
  inventoryNumber: number;
};

/** Wie die übrigen Notfall-Werkzeuge: `games:manage` und `admin:access`. */
async function isSwapAdmin() {
  if (!(await findActionActor("games:manage"))) return false;
  return Boolean(await findActionActor("admin:access"));
}

/** Alle Exemplare mit Inventarnummer — Auswahl des Tauschpartners. */
export async function loadSwapCopies() {
  if (!(await isSwapAdmin())) return { error: "Keine Berechtigung." };

  const copies = await prisma.gameCopy.findMany({
    where: { inventoryNumber: { not: null } },
    orderBy: { inventoryNumber: "asc" },
    select: {
      id: true,
      boardGameId: true,
      inventoryNumber: true,
      boardGame: { select: { title: true } },
    },
  });
  return {
    success: true as const,
    copies: copies.map(({ boardGame, inventoryNumber, ...copy }): SwapCopy => ({
      ...copy,
      title: boardGame.title,
      inventoryNumber: inventoryNumber!,
    })),
  };
}

/**
 * Tauscht die Nummern in einer Transaktion. `expected` sind die im Dialog
 * gezeigten Nummern: Hat sich inzwischen etwas geändert, passiert nichts.
 */
export async function swapInventoryNumbers(
  first: { id: string; inventoryNumber: number },
  second: { id: string; inventoryNumber: number },
) {
  if (!(await isSwapAdmin())) return { error: "Keine Berechtigung." };
  if (first.id === second.id) {
    return { error: "Bitte zwei verschiedene Exemplare wählen." };
  }

  try {
    const slugs = await prisma.$transaction(async (tx) => {
      /** Bedingtes Update: greift nur beim erwarteten Ausgangsstand. */
      async function move(id: string, from: number | null, to: number | null) {
        const { count } = await tx.gameCopy.updateMany({
          where: { id, inventoryNumber: from },
          data: { inventoryNumber: to },
        });
        if (count !== 1) {
          throw new UserFacingError(
            "Die Inventarnummern haben sich inzwischen geändert. Bitte den Dialog neu öffnen.",
          );
        }
      }

      // Die Nummer ist eindeutig: erst eine freigeben, dann umsetzen.
      await move(first.id, first.inventoryNumber, null);
      await move(second.id, second.inventoryNumber, first.inventoryNumber);
      await move(first.id, null, second.inventoryNumber);

      const copies = await tx.gameCopy.findMany({
        where: { id: { in: [first.id, second.id] } },
        select: { boardGame: { select: { slug: true } } },
      });
      return copies.map((copy) => copy.boardGame.slug);
    });

    revalidatePath("/ludothek");
    for (const slug of slugs) revalidatePath(`/ludothek/${slug}`);
    revalidatePath("/admin/bestand");
    return { success: true as const };
  } catch (caught) {
    return { error: actionErrorMessage(caught) };
  }
}
