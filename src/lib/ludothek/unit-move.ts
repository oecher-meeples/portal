import type { DbClient } from "@/lib/utils/prisma";

/**
 * Einzige Schreibstelle für Einheiten-Umzüge (Historie + aktueller Stand) —
 * von `moveStorageUnit` und dem Aufräumen der Event-Einheit (#718) geteilt.
 */
export async function applyUnitMove(
  tx: DbClient,
  unitId: string,
  {
    recordedByMeepleId,
    keeperMeepleId = null,
    parentUnitId = null,
    locationNote = null,
  }: {
    recordedByMeepleId: string;
    keeperMeepleId?: string | null;
    parentUnitId?: string | null;
    locationNote?: string | null;
  },
) {
  const now = new Date();
  await tx.storageUnitMove.updateMany({
    where: { unitId, endedAt: null },
    data: { endedAt: now },
  });
  await tx.storageUnitMove.create({
    data: {
      unitId,
      keeperMeepleId,
      parentUnitId,
      locationNote,
      startedAt: now,
      recordedByMeepleId,
    },
  });
  return tx.storageUnit.update({
    where: { id: unitId },
    data: { keeperMeepleId, parentUnitId, locationNote },
  });
}
