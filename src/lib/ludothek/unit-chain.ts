/**
 * Aufstieg durch die `StorageUnit`-Kette (Karton → Regal → Raum). Tiefenlimit,
 * damit ein (fehlerhafter) Zyklus in `parentUnitId` nie zur Endlosschleife wird.
 * Einzige Stelle dieser Regel — Aufrufer gehen nie selbst durch `parentUnitId`.
 */
export const MAX_UNIT_CHAIN_DEPTH = 20;

export type UnitChainNode = {
  label: string;
  parentUnitId: string | null;
  keeperMeepleId: string | null;
};

/** Walks a unit chain from a leaf up towards the root, stopping at the first
 * keeper found — that person is the pickup orientation point, further
 * ancestor units aren't shown (see #121 Standort-Kette). */
export function walkUnitChain(
  unitId: string,
  unitById: Map<string, UnitChainNode>,
) {
  const labels: string[] = [];
  let keeperMeepleId: string | null = null;
  let currentId: string | null = unitId;
  let depth = 0;

  while (currentId && depth < MAX_UNIT_CHAIN_DEPTH) {
    const unit = unitById.get(currentId);
    if (!unit) break;
    labels.push(unit.label);
    if (unit.keeperMeepleId) {
      keeperMeepleId = unit.keeperMeepleId;
      break;
    }
    currentId = unit.parentUnitId;
    depth += 1;
  }

  return { unitChain: labels.reverse().join(" → "), keeperMeepleId };
}

/** Voller Pfad von der Wurzel bis `unitId` („Regal A → Karton 3"), ohne an
 * einem Verwahrer anzuhalten — für Ansichten, die den ganzen Standort zeigen. */
export function unitChainLabel(
  unitId: string,
  unitById: Map<string, Pick<UnitChainNode, "label" | "parentUnitId">>,
) {
  const labels: string[] = [];
  let currentId: string | null = unitId;
  for (let depth = 0; currentId && depth < MAX_UNIT_CHAIN_DEPTH; depth++) {
    const unit = unitById.get(currentId);
    if (!unit) break;
    labels.push(unit.label);
    currentId = unit.parentUnitId;
  }
  return labels.reverse().join(" → ");
}

/** Erste Einheit auf dem Weg von `unitId` zur Wurzel (inklusive `unitId`
 * selbst), für die `matches` zutrifft — `null`, wenn keine passt. */
export function findUnitAncestor(
  unitId: string,
  parentById: Map<string, string | null>,
  matches: (id: string) => boolean,
): string | null {
  let currentId: string | null = unitId;
  for (let depth = 0; currentId && depth < MAX_UNIT_CHAIN_DEPTH; depth++) {
    if (matches(currentId)) return currentId;
    currentId = parentById.get(currentId) ?? null;
  }
  return null;
}

export type UnitMoveOption = {
  id: string;
  code: string;
  label: string;
  parentUnitId: string | null;
  retired: boolean;
  /** Event-Einheiten sind hier kein Ziel — sie kommen gesondert dazu. */
  event?: boolean;
  /** Gesperrt (#1113) — kein Ziel für Einheiten. */
  locked?: boolean;
  /** `false` (#1113) — kein Ziel für Spiele. */
  acceptsGames?: boolean;
};

/** Was ins Ziel wandert: Einheiten, Spiele oder beides (#1113). */
export type UnitMoveCargo = { units: boolean; games: boolean };

/**
 * Mögliche Ziele beim Umlagern aus bzw. von `unitId` (#1031): alle aktiven
 * Einheiten außer ihr selbst und allem, was in ihr steht (sonst entstünde ein
 * Kreis). Wandern Einheiten, fallen gesperrte Ziele weg; wandern Spiele,
 * solche ohne „Kann Spiele aufnehmen“ (#1113). Das Label zeigt Code und
 * vollen Pfad.
 */
export function unitMoveTargets(
  unitId: string,
  units: UnitMoveOption[],
  cargo: UnitMoveCargo = { units: true, games: false },
) {
  const unitById = new Map(units.map((unit) => [unit.id, unit]));
  const parentById = new Map(units.map((u) => [u.id, u.parentUnitId]));
  return units
    .filter(
      (unit) =>
        !unit.retired &&
        !unit.event &&
        !(cargo.units && unit.locked) &&
        !(cargo.games && unit.acceptsGames === false) &&
        !findUnitAncestor(unit.id, parentById, (id) => id === unitId),
    )
    .map((unit) => ({
      id: unit.id,
      label: `${unit.code} · ${unitChainLabel(unit.id, unitById)}`,
    }));
}

/**
 * Wirksamer Verwahrer einer Einheit (#1036): der eigene, sonst der der nächsten
 * übergeordneten Einheit mit Verwahrer. `unit` ist die Einheit, an der er
 * hängt, `inheritedFrom` deren Label, wenn er geerbt ist.
 */
export function resolveUnitKeeper<U extends UnitChainNode>(
  unitId: string,
  unitById: Map<string, U>,
) {
  let currentId: string | null = unitId;
  for (let depth = 0; currentId && depth < MAX_UNIT_CHAIN_DEPTH; depth++) {
    const unit: U | undefined = unitById.get(currentId);
    if (!unit) break;
    if (unit.keeperMeepleId) {
      return { unit, inheritedFrom: currentId === unitId ? null : unit.label };
    }
    currentId = unit.parentUnitId;
  }
  return null;
}
