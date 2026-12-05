import { describe, expect, it } from "vitest";
import {
  removeGroup,
  selectionGroups,
  toggleBranch,
  type UnitSelection,
} from "@/lib/ludothek/unit-selection";

const unit = (
  id: string,
  parentUnitId: string | null = null,
  retired = false,
) => ({ id, code: id, parentUnitId, retired });

const units = [
  unit("b-regal"),
  unit("box-2", "b-regal"),
  unit("box-10", "b-regal"),
  unit("leer", "b-regal"),
  unit("alt", "b-regal", true),
  unit("a-tasche"),
];
const games = [{ unitId: "box-10" }, { unitId: "box-2" }, { unitId: "box-2" }];

const shown = (selection: UnitSelection) =>
  selectionGroups(selection, units, games).map(
    (group) => `${group.unit.id}:${group.games.length}`,
  );

describe("unit selection (#1042)", () => {
  const branch = toggleBranch(new Map(), "b-regal", units);

  it("adds a unit with its sub units as flat groups, skipping empty ones", () => {
    expect(shown(branch)).toEqual(["b-regal:0", "box-2:2", "box-10:1"]);
  });

  it("removes the whole branch on the second press", () => {
    expect(toggleBranch(branch, "b-regal", units).size).toBe(0);
  });

  it("removes a single group without raising empty sub units", () => {
    expect(shown(removeGroup(branch, "b-regal"))).toEqual([
      "box-2:2",
      "box-10:1",
    ]);
  });

  it("keeps a unit that was picked itself even when empty", () => {
    const selection = toggleBranch(branch, "a-tasche", units);

    expect(shown(selection)[0]).toBe("a-tasche:0");
  });
});
