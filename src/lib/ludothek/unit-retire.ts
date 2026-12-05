/** Stilllegen einer Aufbewahrungseinheit (#1043). */
import { GameInventoryStatus, HoldingOrigin } from "@prisma/client";
import { prisma } from "@/lib/utils/prisma";
import { closeAndOpen, ensureUnsortiertUnit } from "@/lib/ludothek/holdings";
import { HoldingConflictError } from "@/lib/ludothek/errors";

/**
 * Nur eine leere Einheit lässt sich stilllegen. Deinventarisierte Exemplare
 * zählen nicht als Inhalt: Sie wandern nach „Unsortiert“, damit jedes Exemplar
 * seinen einen offenen Aufenthalt behält.
 */
export async function retireUnit(unitId: string, actorMeepleId: string) {
  return prisma.$transaction(async (tx) => {
    const [games, childUnits, deinventorised] = await Promise.all([
      tx.gameHolding.count({
        where: {
          unitId,
          endedAt: null,
          gameCopy: { status: { not: GameInventoryStatus.DEINVENTARISED } },
        },
      }),
      tx.storageUnit.count({
        where: { parentUnitId: unitId, retiredAt: null },
      }),
      tx.gameHolding.findMany({
        where: {
          unitId,
          endedAt: null,
          gameCopy: { status: GameInventoryStatus.DEINVENTARISED },
        },
      }),
    ]);
    if (games > 0 || childUnits > 0) {
      throw new HoldingConflictError(
        "Diese Einheit ist nicht leer — erst Spiele und untergeordnete Einheiten umlagern.",
      );
    }

    if (deinventorised.length > 0) {
      const unsorted = await ensureUnsortiertUnit(tx);
      if (unsorted.id === unitId) {
        throw new HoldingConflictError(
          "„Unsortiert“ enthält noch deinventarisierte Exemplare — erst umlagern.",
        );
      }
      for (const previous of deinventorised) {
        await closeAndOpen(tx, {
          gameCopyId: previous.gameCopyId,
          previous,
          target: { unitId: unsorted.id },
          origin: HoldingOrigin.RELOCATION,
          recordedByMeepleId: actorMeepleId,
          confirmedAt: new Date(),
        });
      }
    }

    await tx.storageUnit.update({
      where: { id: unitId },
      data: { retiredAt: new Date() },
    });
  });
}
