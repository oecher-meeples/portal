import { describe, expect, it } from "vitest";
import {
  buildUnitTreeRows,
  canDropUnit,
  DEFAULT_UNIT_TREE_FILTERS,
  NO_KEEPER,
  ROOT_LEVEL,
  type UnitSort,
  type UnitTreeFilters,
  type UnitTreeNode,
} from "@/lib/ludothek/unit-tree";

function node(
  id: string,
  parentUnitId: string | null = null,
  over: Partial<UnitTreeNode> = {},
): UnitTreeNode {
  return {
    id,
    code: id,
    kind: "BOX",
    label: `Label ${id}`,
    parentUnitId,
    category: null,
    retired: false,
    locked: false,
    acceptsGames: true,
    effectiveKeeperMeepleId: null,
    keeperName: null,
    locationChain: "",
    gameCount: 0,
    gameSearchText: "",
    ...over,
  };
}

const units = [
  node("keller"),
  node("regal", "keller", { kind: "SHELF" }),
  node("box-1", "regal", { gameCount: 2, gameSearchText: "Azul 17" }),
  node("box-2", "regal"),
  node("event", null, { kind: "EVENT", label: "Spielenacht" }),
  node("box-3", "event"),
  node("alt", "keller", { retired: true }),
];

type Options = {
  sort?: UnitSort;
  collapsed?: string[];
  revealed?: string[];
};

function build(filters: Partial<UnitTreeFilters>, options: Options = {}) {
  return buildUnitTreeRows(units, {
    filters: { ...DEFAULT_UNIT_TREE_FILTERS, ...filters },
    sort: options.sort ?? { key: "code", direction: "asc" },
    collapsed: new Set(options.collapsed),
    revealed: new Set(options.revealed),
  });
}

/** Zeilen als Kurzschrift: Punkte = Tiefe, `?` = nur Weg, `+n` = verborgen. */
function rows(filters: Partial<UnitTreeFilters> = {}, options: Options = {}) {
  return build(filters, options).map((row) =>
    row.type === "unit"
      ? `${"·".repeat(row.depth)}${row.unit.id}${row.dimmed ? "?" : ""}`
      : `${"·".repeat(row.depth)}+${row.count}`,
  );
}

describe("buildUnitTreeRows (#1041)", () => {
  it("nests units and lifts the content of hidden events to the root", () => {
    expect(rows()).toEqual(["box-3", "keller", "·regal", "··box-1", "··box-2"]);
  });

  it("names the hidden event a unit stands in", () => {
    expect(build({})[0]).toMatchObject({ eventHint: "Spielenacht" });
  });

  it("shows event and retired units on demand", () => {
    expect(rows({ showEvents: true, showRetired: true })).toEqual([
      "event",
      "·box-3",
      "keller",
      "·alt",
      "·regal",
      "··box-1",
      "··box-2",
    ]);
  });

  it("keeps the way to a hit and counts the hidden units per level", () => {
    expect(rows({ query: "azul" })).toEqual([
      "keller?",
      "·regal?",
      "··box-1",
      "··+1",
      "+1",
    ]);
  });

  it("finds a code with optional prefix and without leading zeros (#1120)", () => {
    expect(rows({ query: "box-0003" })).toEqual(["box-3", "+1"]);
  });

  it("reveals the hidden units of one level", () => {
    expect(rows({ query: "azul" }, { revealed: [ROOT_LEVEL] })).toEqual([
      "box-3?",
      "keller?",
      "·regal?",
      "··box-1",
      "··+1",
    ]);
  });

  it("hides the content of a collapsed unit", () => {
    expect(rows({}, { collapsed: ["keller"] })).toEqual(["box-3", "keller"]);
  });

  it("sorts within a level", () => {
    expect(rows({}, { sort: { key: "code", direction: "desc" } })).toEqual([
      "keller",
      "·regal",
      "··box-2",
      "··box-1",
      "box-3",
    ]);
  });

  it("filters by place, kind and occupancy", () => {
    expect(
      rows({ withinUnitId: "keller", kind: "BOX", occupancy: "empty" }),
    ).toEqual(["keller?", "·regal?", "··box-2", "··+1", "+1"]);
  });

  it("filters by keeper and category", () => {
    expect(rows({ keeper: "m-1" })).toEqual(["+2"]);
    expect(rows({ category: "FAMILY" as never })).toEqual(["+2"]);
    expect(rows({ keeper: NO_KEEPER })).toHaveLength(5);
  });
});

describe("canDropUnit", () => {
  it("refuses itself, its content, retired units and the current place", () => {
    expect(canDropUnit(units, "regal", "regal")).toBe(false);
    expect(canDropUnit(units, "regal", "box-1")).toBe(false);
    expect(canDropUnit(units, "regal", "alt")).toBe(false);
    expect(canDropUnit(units, "regal", "keller")).toBe(false);
    expect(canDropUnit(units, "keller", null)).toBe(false);
  });

  it("allows another unit, an event unit and the root level", () => {
    expect(canDropUnit(units, "box-1", "keller")).toBe(true);
    expect(canDropUnit(units, "box-1", "event")).toBe(true);
    expect(canDropUnit(units, "box-3", null)).toBe(true);
  });
  it("refuses to drag a locked unit or drop into one (#1113)", () => {
    const locked = units.map((unit) =>
      unit.id === "keller" || unit.id === "box-1"
        ? { ...unit, locked: true }
        : unit,
    );
    expect(canDropUnit(locked, "box-1", null)).toBe(false);
    expect(canDropUnit(locked, "box-3", "keller")).toBe(false);
    expect(canDropUnit(locked, "box-3", "regal")).toBe(true);
  });
});
