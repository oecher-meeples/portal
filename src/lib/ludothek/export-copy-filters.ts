/* Filter, die erst im Code greifen (Zustand, Standort) — geteilt von
 * Bestands-Export (#905) und Korrekturen-Export (#1025). */
import type { ExportZustand } from "@/lib/ludothek/bestand-export-config";
import type { ExportStandort } from "@/lib/ludothek/export-config-storage";
import { findUnitAncestor, walkUnitChain } from "@/lib/ludothek/unit-chain";
import { prisma } from "@/lib/utils/prisma";

/** Wo der offene Aufenthalt eines Exemplars liegt. */
export type OpenLocation = {
  openUnitId: string | null;
  openMemberId: string | null;
};

export function zustandMatcher(selected: ExportZustand[]) {
  if (selected.length === 0) return () => true;
  return (zustand: string) =>
    selected.some((option) =>
      option === "ausgeliehen"
        ? zustand.startsWith("ausgeliehen")
        : zustand === option,
    );
}

/**
 * „Bei Person X“ (Halter des Exemplars oder Verwahrer des Regals, in dem es
 * liegt) oder „in Einheit Y“ (auch in darin liegenden Einheiten). `null`,
 * wenn kein Standortfilter gesetzt ist.
 */
export async function standortMatcher({ memberIds, unitIds }: ExportStandort) {
  if (memberIds.length === 0 && unitIds.length === 0) return null;

  const [units, keeperMeeples] = await Promise.all([
    prisma.storageUnit.findMany({
      select: {
        id: true,
        label: true,
        parentUnitId: true,
        keeperMeepleId: true,
      },
    }),
    memberIds.length > 0
      ? prisma.meeple.findMany({
          where: { member: { id: { in: memberIds } } },
          select: { id: true },
        })
      : [],
  ]);
  const unitById = new Map(units.map((unit) => [unit.id, unit]));
  const parentById = new Map(units.map((unit) => [unit.id, unit.parentUnitId]));
  const keeperIds = new Set(keeperMeeples.map((meeple) => meeple.id));

  return ({ openUnitId, openMemberId }: OpenLocation) => {
    if (openMemberId && memberIds.includes(openMemberId)) return true;
    if (!openUnitId) return false;
    if (
      findUnitAncestor(openUnitId, parentById, (id) => unitIds.includes(id))
    ) {
      return true;
    }
    const { keeperMeepleId } = walkUnitChain(openUnitId, unitById);
    return keeperMeepleId !== null && keeperIds.has(keeperMeepleId);
  };
}
