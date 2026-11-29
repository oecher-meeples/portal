import type { StorageUnitKind } from "@prisma/client";
import { prisma, type DbClient } from "@/lib/utils/prisma";
import { MAX_UNIT_CHAIN_DEPTH } from "@/lib/ludothek/unit-chain";

export type EventUnitTreeNode = {
  id: string;
  code: string;
  label: string;
  kind: StorageUnitKind;
  parentUnitId: string | null;
  /** Für dieses Event angelegtes Event-Regal (#756) statt per Umlagerung angehängt. */
  createdForEvent: boolean;
  /** Offene Aufenthalte direkt in dieser Einheit. */
  copyCount: number;
  depth: number;
};

export type EventUnitTree = {
  /** Die Event-Einheit wurde bereits aufgeräumt (stillgelegt, #757). */
  retired: boolean;
  root: EventUnitTreeNode;
  /** Alle angehängten, nicht stillgelegten Einheiten, Elter vor Kind. */
  attached: EventUnitTreeNode[];
};

/** Event-Einheit samt darunter hängender Einheiten (#756), ohne stillgelegte; `null` ohne Event-Einheit. */
export async function listEventUnitTree(
  eventId: string,
  tx: DbClient = prisma,
): Promise<EventUnitTree | null> {
  const select = {
    id: true,
    code: true,
    label: true,
    kind: true,
    parentUnitId: true,
    createdForEventId: true,
    retiredAt: true,
  } as const;
  const rootUnit = await tx.storageUnit.findUnique({
    where: { eventId },
    select,
  });
  if (!rootUnit) return null;

  const units = [{ ...rootUnit, depth: 0 }];
  let frontier = [rootUnit.id];
  for (
    let depth = 1;
    frontier.length && depth <= MAX_UNIT_CHAIN_DEPTH;
    depth++
  ) {
    const children = await tx.storageUnit.findMany({
      where: { parentUnitId: { in: frontier }, retiredAt: null },
      orderBy: { label: "asc" },
      select,
    });
    const known = new Set(units.map((u) => u.id));
    const fresh = children.filter((child) => !known.has(child.id));
    units.push(...fresh.map((child) => ({ ...child, depth })));
    frontier = fresh.map((child) => child.id);
  }

  const holdings = await tx.gameHolding.findMany({
    where: { unitId: { in: units.map((u) => u.id) }, endedAt: null },
    select: { unitId: true },
  });
  const countByUnit = new Map<string | null, number>();
  for (const { unitId } of holdings) {
    countByUnit.set(unitId, (countByUnit.get(unitId) ?? 0) + 1);
  }

  const nodes = orderDepthFirst(units).map(
    ({ createdForEventId, ...unit }): EventUnitTreeNode => ({
      id: unit.id,
      code: unit.code,
      label: unit.label,
      kind: unit.kind,
      parentUnitId: unit.parentUnitId,
      depth: unit.depth,
      createdForEvent: createdForEventId === eventId,
      copyCount: countByUnit.get(unit.id) ?? 0,
    }),
  );
  const [root, ...attached] = nodes;
  return { retired: Boolean(rootUnit.retiredAt), root, attached };
}

function orderDepthFirst<T extends { id: string; parentUnitId: string | null }>(
  units: T[],
): T[] {
  const byParent = new Map<string | null, T[]>();
  for (const unit of units) {
    const list = byParent.get(unit.parentUnitId) ?? [];
    list.push(unit);
    byParent.set(unit.parentUnitId, list);
  }
  const ordered: T[] = [];
  const visit = (unit: T) => {
    ordered.push(unit);
    for (const child of byParent.get(unit.id) ?? []) visit(child);
  };
  visit(units[0]);
  return ordered;
}
