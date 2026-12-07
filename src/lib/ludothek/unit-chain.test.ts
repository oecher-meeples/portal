import { describe, expect, it } from "vitest";
import {
  MAX_UNIT_CHAIN_DEPTH,
  findUnitAncestor,
  resolveUnitKeeper,
  unitChainLabel,
  unitMoveTargets,
} from "./unit-chain";

const UNITS = new Map([
  ["karton", { label: "Karton 3", parentUnitId: "regal" }],
  ["regal", { label: "Regal A", parentUnitId: "raum" }],
  ["raum", { label: "Raum", parentUnitId: null }],
]);

describe("unitChainLabel", () => {
  it("joins the whole chain from the root down to the unit", () => {
    expect(unitChainLabel("karton", UNITS)).toBe("Raum → Regal A → Karton 3");
  });

  it("is empty for an unknown unit", () => {
    expect(unitChainLabel("missing", UNITS)).toBe("");
  });

  it("stops at the depth limit instead of looping on a cycle", () => {
    const cycle = new Map([
      ["a", { label: "A", parentUnitId: "b" }],
      ["b", { label: "B", parentUnitId: "a" }],
    ]);

    expect(unitChainLabel("a", cycle).split(" → ")).toHaveLength(
      MAX_UNIT_CHAIN_DEPTH,
    );
  });
});

describe("findUnitAncestor", () => {
  const parentById = new Map<string, string | null>([
    ["karton", "regal"],
    ["regal", "raum"],
    ["raum", null],
  ]);

  it("matches the unit itself first", () => {
    expect(findUnitAncestor("karton", parentById, () => true)).toBe("karton");
  });

  it("finds the nearest matching ancestor", () => {
    expect(findUnitAncestor("karton", parentById, (id) => id === "raum")).toBe(
      "raum",
    );
  });

  it("returns null when nothing on the way matches", () => {
    expect(findUnitAncestor("karton", parentById, () => false)).toBeNull();
  });
});

describe("unitMoveTargets (#1031)", () => {
  const unit = (id: string, parentUnitId: string | null, retired = false) => ({
    id,
    code: id.toUpperCase(),
    label: id,
    parentUnitId,
    retired,
  });
  const units = [
    unit("regal", null),
    unit("box", "regal"),
    unit("beutel", "box"),
    unit("keller", null),
    unit("alt", null, true),
  ];

  it("excludes the unit itself, its contents and retired units", () => {
    expect(unitMoveTargets("box", units)).toEqual([
      { id: "regal", label: "REGAL · regal" },
      { id: "keller", label: "KELLER · keller" },
    ]);
  });
  it("drops locked targets for units and closed ones for games (#1113)", () => {
    const flagged = [
      { ...unit("tresor", null), locked: true },
      { ...unit("deko", null), acceptsGames: false },
    ];
    const ids = (cargo?: { units: boolean; games: boolean }) =>
      unitMoveTargets("x", flagged, cargo).map((target) => target.id);

    expect(ids()).toEqual(["deko"]);
    expect(ids({ units: false, games: true })).toEqual(["tresor"]);
    expect(ids({ units: true, games: true })).toEqual([]);
  });
});

describe("resolveUnitKeeper (#1036)", () => {
  const unit = (
    label: string,
    parentUnitId: string | null,
    keeperMeepleId: string | null = null,
  ) => ({ label, parentUnitId, keeperMeepleId });
  const units = new Map([
    ["keller", unit("Keller", null, "juergen")],
    ["regal", unit("Regal", "keller")],
    ["box", unit("Box", "regal")],
    ["eigene", unit("Eigene", "keller", "alex")],
    ["lose", unit("Lose", null)],
  ]);

  it("prefers the own keeper", () => {
    expect(resolveUnitKeeper("eigene", units)).toMatchObject({
      unit: { keeperMeepleId: "alex" },
      inheritedFrom: null,
    });
  });

  it("inherits from the nearest ancestor with a keeper", () => {
    expect(resolveUnitKeeper("box", units)).toMatchObject({
      unit: { keeperMeepleId: "juergen" },
      inheritedFrom: "Keller",
    });
  });

  it("returns null when nobody in the chain keeps it", () => {
    expect(resolveUnitKeeper("lose", units)).toBeNull();
  });
});
