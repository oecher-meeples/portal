/**
 * Baum der Aufbewahrungseinheiten (#1041): Aufbau, Filter, Sortierung und
 * Ablageregeln der Übersicht. Reine Funktionen, ohne Datenbank.
 */
import type { ShelfCategory, StorageUnitKind } from "@prisma/client";
import { findUnitAncestor } from "@/lib/ludothek/unit-chain";
import { matchesUnitCode } from "@/lib/inventory/codes";

export const STORAGE_UNIT_KIND_LABELS: Record<StorageUnitKind, string> = {
  BOX: "Karton",
  SHELF: "Regal",
  EVENT: "Event",
  COMPARTMENT: "Fach",
  DIGITAL: "Digital",
};

export type UnitTreeNode = {
  id: string;
  code: string;
  kind: StorageUnitKind;
  label: string;
  parentUnitId: string | null;
  category: ShelfCategory | null;
  retired: boolean;
  /** Gesperrt (#1113): nicht umlagerbar, kein Ziel für Einheiten. */
  locked: boolean;
  /** „Kann Spiele aufnehmen“ (#1113). */
  acceptsGames: boolean;
  /** Wirksamer Verwahrer (eigener oder geerbter). */
  effectiveKeeperMeepleId: string | null;
  keeperName: string | null;
  locationChain: string;
  gameCount: number;
  /** Titel und Inventarnummern der direkt enthaltenen Spiele. */
  gameSearchText: string;
};

/** Filterwert „Einheiten ohne Verwahrer“. */
export const NO_KEEPER = "none";

export type UnitTreeFilters = {
  query: string;
  kind: StorageUnitKind | "";
  /** Meeple-Id, `NO_KEEPER` oder leer. */
  keeper: string;
  category: ShelfCategory | "";
  /** Nur Einheiten, die (auch mittelbar) in dieser Einheit liegen. */
  withinUnitId: string | null;
  occupancy: "" | "empty" | "filled";
  showRetired: boolean;
  showEvents: boolean;
};

export const DEFAULT_UNIT_TREE_FILTERS: UnitTreeFilters = {
  query: "",
  kind: "",
  keeper: "",
  category: "",
  withinUnitId: null,
  occupancy: "",
  showRetired: false,
  showEvents: false,
};

export type UnitSortKey = "code" | "label" | "kind" | "keeper" | "games";
export type UnitSort = { key: UnitSortKey; direction: "asc" | "desc" };

/** Schlüssel der Wurzelebene in `revealed` und den Platzhalterzeilen. */
export const ROOT_LEVEL = "root";

export type UnitTreeRow<U> =
  | {
      type: "unit";
      unit: U;
      depth: number;
      /** Passt selbst nicht zum Filter, steht nur als Weg zum Treffer da. */
      dimmed: boolean;
      hasChildren: boolean;
      /** Label der ausgeblendeten Event-Einheit, in der sie steht. */
      eventHint: string | null;
    }
  | { type: "hidden"; levelKey: string; depth: number; count: number };

const collator = new Intl.Collator("de", { numeric: true });

function compareBy(key: UnitSortKey) {
  return (a: UnitTreeNode, b: UnitTreeNode) => {
    const primary =
      key === "games"
        ? a.gameCount - b.gameCount
        : key === "keeper"
          ? collator.compare(a.keeperName ?? "", b.keeperName ?? "")
          : key === "kind"
            ? collator.compare(
                STORAGE_UNIT_KIND_LABELS[a.kind],
                STORAGE_UNIT_KIND_LABELS[b.kind],
              )
            : collator.compare(a[key], b[key]);
    return primary || collator.compare(a.code, b.code);
  };
}

function matcher(
  filters: UnitTreeFilters,
  parentById: Map<string, string | null>,
) {
  const query = filters.query.trim().toLocaleLowerCase("de");
  const isWithin = (unit: UnitTreeNode) =>
    unit.parentUnitId !== null &&
    findUnitAncestor(
      unit.parentUnitId,
      parentById,
      (id) => id === filters.withinUnitId,
    ) !== null;

  return (unit: UnitTreeNode) => {
    if (filters.kind && unit.kind !== filters.kind) return false;
    if (filters.category && unit.category !== filters.category) return false;
    if (filters.keeper) {
      const wanted = filters.keeper === NO_KEEPER ? null : filters.keeper;
      if (unit.effectiveKeeperMeepleId !== wanted) return false;
    }
    if (filters.occupancy === "empty" && unit.gameCount > 0) return false;
    if (filters.occupancy === "filled" && unit.gameCount === 0) return false;
    if (filters.withinUnitId && !isWithin(unit)) return false;
    if (!query) return true;
    // Code mit optionalem Präfix: `0001`, `e-0001`, `OM-E-0001` (#1120).
    if (matchesUnitCode(filters.query, unit.code)) return true;
    return [
      unit.code,
      unit.label,
      unit.locationChain,
      unit.keeperName ?? "",
      unit.gameSearchText,
    ].some((text) => text.toLocaleLowerCase("de").includes(query));
  };
}

/**
 * Die sichtbaren Zeilen des Baums in Anzeigereihenfolge. Ausgeschaltete
 * stillgelegte und Event-Einheiten gibt es hier nicht; was darin steht, rückt
 * zur nächsten sichtbaren übergeordneten Einheit auf. Vom Filter verborgene
 * Einheiten werden je Ebene gezählt, bis die Ebene aufgedeckt ist.
 */
export function buildUnitTreeRows<U extends UnitTreeNode>(
  units: U[],
  {
    filters,
    sort,
    collapsed,
    revealed,
  }: {
    filters: UnitTreeFilters;
    sort: UnitSort;
    collapsed: ReadonlySet<string>;
    revealed: ReadonlySet<string>;
  },
): UnitTreeRow<U>[] {
  const byId = new Map(units.map((unit) => [unit.id, unit]));
  const parentById = new Map(units.map((u) => [u.id, u.parentUnitId]));
  const isPresent = (unit: U) =>
    (filters.showRetired || !unit.retired) &&
    (filters.showEvents || unit.kind !== "EVENT");

  const childrenOf = new Map<string, U[]>();
  const eventHintById = new Map<string, string>();
  for (const unit of units.filter(isPresent)) {
    const parentId = unit.parentUnitId
      ? findUnitAncestor(unit.parentUnitId, parentById, (id) => {
          const parent = byId.get(id);
          return parent !== undefined && isPresent(parent);
        })
      : null;
    const directParent = byId.get(unit.parentUnitId ?? "");
    if (directParent?.kind === "EVENT" && !filters.showEvents) {
      eventHintById.set(unit.id, directParent.label);
    }
    const key = parentId ?? ROOT_LEVEL;
    childrenOf.set(key, [...(childrenOf.get(key) ?? []), unit]);
  }

  const matches = matcher(filters, parentById);
  const isRelevant = (unit: U): boolean =>
    matches(unit) || (childrenOf.get(unit.id) ?? []).some(isRelevant);

  const compare = compareBy(sort.key);
  const sign = sort.direction === "asc" ? 1 : -1;
  const rows: UnitTreeRow<U>[] = [];

  function emit(levelKey: string, depth: number) {
    const siblings = [...(childrenOf.get(levelKey) ?? [])].sort(
      (a, b) => sign * compare(a, b),
    );
    const shown = revealed.has(levelKey)
      ? siblings
      : siblings.filter(isRelevant);
    for (const unit of shown) {
      const hasChildren = childrenOf.has(unit.id);
      rows.push({
        type: "unit",
        unit,
        depth,
        dimmed: !matches(unit),
        hasChildren,
        eventHint: eventHintById.get(unit.id) ?? null,
      });
      if (hasChildren && !collapsed.has(unit.id)) emit(unit.id, depth + 1);
    }
    const count = siblings.length - shown.length;
    if (count > 0) rows.push({ type: "hidden", levelKey, depth, count });
  }

  emit(ROOT_LEVEL, 0);
  return rows;
}

/**
 * Ob `draggedId` auf `targetId` (`null` = oberste Ebene) abgelegt werden darf:
 * nicht in sich selbst oder den eigenen Inhalt, nicht in Stillgelegtes und
 * nicht dorthin, wo sie schon steht.
 */
export function canDropUnit(
  units: Pick<UnitTreeNode, "id" | "parentUnitId" | "retired" | "locked">[],
  draggedId: string,
  targetId: string | null,
) {
  const dragged = units.find((unit) => unit.id === draggedId);
  if (!dragged || dragged.locked || dragged.parentUnitId === targetId) {
    return false;
  }
  if (targetId === null) return true;
  const target = units.find((unit) => unit.id === targetId);
  // Gesperrt (#1113): nimmt keine Einheit auf.
  if (!target || target.retired || target.locked) return false;
  const parentById = new Map(units.map((u) => [u.id, u.parentUnitId]));
  return !findUnitAncestor(targetId, parentById, (id) => id === draggedId);
}
