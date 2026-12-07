/**
 * Mehrere Aufbewahrungseinheiten in einem Rutsch anlegen (#1112): ein
 * Label-Muster wie `Regal x`, dessen `x` fortlaufend nummeriert wird.
 */
import type { StorageUnitKind } from "@prisma/client";
import { prisma } from "@/lib/utils/prisma";
import { insertStorageUnit } from "@/lib/ludothek/storage-unit-create";
import {
  BULK_UNIT_MAX,
  hasNumberPlaceholder,
  planBulkUnitLabels,
} from "@/lib/ludothek/storage-unit-bulk-plan";

export type BulkCreateStorageUnitsInput = {
  kind: StorageUnitKind;
  pattern: string;
  count: number;
  parentUnitId: string | null;
};

/** Legt die geplanten Einheiten in einer Transaktion an — ohne
 * Rechteprüfung, die liegt beim Aufrufer. */
export async function insertStorageUnitsBulk(
  input: BulkCreateStorageUnitsInput,
) {
  const pattern = input.pattern.trim();
  if (!hasNumberPlaceholder(pattern)) {
    return {
      error: "Das Label braucht ein „x“ als Platzhalter für die Nummer.",
    };
  }
  if (
    !Number.isInteger(input.count) ||
    input.count < 1 ||
    input.count > BULK_UNIT_MAX
  ) {
    return { error: `Bitte eine Anzahl von 1 bis ${BULK_UNIT_MAX} angeben.` };
  }

  return prisma.$transaction(async (tx) => {
    if (input.parentUnitId) {
      const parent = await tx.storageUnit.findUnique({
        where: { id: input.parentUnitId },
        select: { retiredAt: true },
      });
      if (!parent || parent.retiredAt) {
        return { error: "Übergeordnete Einheit nicht gefunden." };
      }
    }
    const existing = await tx.storageUnit.findMany({
      where: { retiredAt: null },
      select: { label: true },
    });
    const labels = planBulkUnitLabels(
      pattern,
      input.count,
      existing.map((unit) => unit.label),
    );
    for (const label of labels) {
      const result = await insertStorageUnit(
        { kind: input.kind, label, parentUnitId: input.parentUnitId },
        tx,
      );
      if ("error" in result) throw new Error(result.error);
    }
    return { success: true as const, labels };
  });
}
