import type { DbClient } from "@/lib/utils/prisma";
import { requireUnitParentChangeAllowed } from "@/lib/ludothek/unit-guards";

/**
 * Einzige Schreibstelle für Einheiten-Umzüge (Historie + aktueller Stand) —
 * von `moveStorageUnit` und dem Aufräumen der Event-Einheit (#718) geteilt.
 * Prüft die Sperre (#1113); nur das automatische Aufräumen des Systems
 * (`system: true`) darf eine gesperrte Einheit aus dem Event lösen.
 */
export async function applyUnitMove(
  tx: DbClient,
  unitId: string,
  {
    recordedByMeepleId,
    keeperMeepleId = null,
    parentUnitId = null,
    locationNote = null,
    system = false,
  }: {
    recordedByMeepleId: string;
    keeperMeepleId?: string | null;
    parentUnitId?: string | null;
    locationNote?: string | null;
    system?: boolean;
  },
) {
  if (!system) {
    await requireUnitParentChangeAllowed(tx, unitId, parentUnitId);
  }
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
