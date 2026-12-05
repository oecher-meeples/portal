/**
 * Welche Einheiten rechts neben dem Baum ihre Spiele zeigen (#1042).
 * Reine Funktionen, ohne Datenbank.
 */
import { findUnitAncestor } from "@/lib/ludothek/unit-chain";

type Unit = {
  id: string;
  code: string;
  parentUnitId: string | null;
  retired: boolean;
};

/** Eingeblendete Einheiten; `true` = ihr Pfeil wurde selbst betätigt (dann
 * bleibt ihre Gruppe auch leer stehen). */
export type UnitSelection = ReadonlyMap<string, boolean>;

const collator = new Intl.Collator("de", { numeric: true });

/** Alle Einheiten in Baumreihenfolge (nach Code je Ebene). */
function inTreeOrder<U extends Unit>(units: U[]) {
  const ids = new Set(units.map((unit) => unit.id));
  const childrenOf = new Map<string | null, U[]>();
  for (const unit of units) {
    const key =
      unit.parentUnitId && ids.has(unit.parentUnitId)
        ? unit.parentUnitId
        : null;
    childrenOf.set(key, [...(childrenOf.get(key) ?? []), unit]);
  }
  const ordered: U[] = [];
  function visit(parentId: string | null) {
    const children = [...(childrenOf.get(parentId) ?? [])].sort((a, b) =>
      collator.compare(a.code, b.code),
    );
    for (const child of children) {
      ordered.push(child);
      visit(child.id);
    }
  }
  visit(null);
  return ordered;
}

/** Pfeil im Baum: blendet die Einheit samt aller Untereinheiten ein — oder,
 * wenn sie schon eingeblendet ist, den ganzen Zweig wieder aus. */
export function toggleBranch(
  selection: UnitSelection,
  unitId: string,
  units: Unit[],
): UnitSelection {
  const parentById = new Map(units.map((u) => [u.id, u.parentUnitId]));
  const branch = units.filter(
    (unit) =>
      findUnitAncestor(unit.id, parentById, (id) => id === unitId) !== null,
  );
  const next = new Map(selection);
  if (selection.has(unitId)) {
    for (const unit of branch) next.delete(unit.id);
  } else {
    for (const unit of branch) {
      if (unit.id === unitId) next.set(unit.id, true);
      else if (!unit.retired) next.set(unit.id, next.get(unit.id) ?? false);
    }
  }
  return next;
}

/** Pfeil an einer Gruppe: nimmt nur diese Einheit aus der Anzeige. */
export function removeGroup(
  selection: UnitSelection,
  unitId: string,
): UnitSelection {
  const next = new Map(selection);
  next.delete(unitId);
  return next;
}

/** Die flachen Gruppen der Spieletabelle in Baumreihenfolge. */
export function selectionGroups<U extends Unit, G extends { unitId: string }>(
  selection: UnitSelection,
  units: U[],
  games: G[],
) {
  return inTreeOrder(units)
    .filter((unit) => selection.has(unit.id))
    .map((unit) => ({
      unit,
      games: games.filter((game) => game.unitId === unit.id),
    }))
    .filter((group) => group.games.length > 0 || selection.get(group.unit.id));
}
