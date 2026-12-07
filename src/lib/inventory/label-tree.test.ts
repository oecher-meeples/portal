import { describe, expect, it } from "vitest";
import { buildLabelTreeSections } from "./label-tree";

const unit = (
  id: string,
  parentUnitId: string | null,
  over: { retired?: boolean; event?: boolean } = {},
) => ({ id, label: id, parentUnitId, ...over });

const UNITS = [
  unit("Keller", null),
  unit("Regal B", "Keller"),
  unit("Regal A", "Keller"),
  unit("Kiste", "Keller"),
  unit("Fach 10", "Regal A"),
  unit("Fach 2", "Regal A"),
  unit("Fach 1", "Regal B"),
  unit("Alt", "Regal B", { retired: true }),
  unit("Event", "Keller", { event: true }),
  unit("Box im Fach", "Fach 2"),
];

const ids = (rootId: string) =>
  buildLabelTreeSections(UNITS, rootId).map((section) => [
    section.heading,
    section.units.map((u) => u.id),
  ]);

describe("buildLabelTreeSections (#1118)", () => {
  it("builds one section per unit with children, depth first and naturally sorted", () => {
    expect(ids("Keller")).toEqual([
      ["Keller", ["Keller", "Kiste"]],
      ["Regal A", ["Regal A", "Fach 10"]],
      ["Fach 2", ["Fach 2", "Box im Fach"]],
      ["Regal B", ["Regal B", "Fach 1"]],
    ]);
  });

  it("sorts labels naturally", () => {
    const sections = buildLabelTreeSections(
      [unit("R", null), unit("Fach 10", "R"), unit("Fach 2", "R")],
      "R",
    );
    expect(sections[0].units.map((u) => u.id)).toEqual([
      "R",
      "Fach 2",
      "Fach 10",
    ]);
  });

  it("prints a leaf root as a single label", () => {
    expect(ids("Kiste")).toEqual([["Kiste", ["Kiste"]]]);
  });

  it("returns nothing for an unknown, retired or event root", () => {
    expect(ids("nope")).toEqual([]);
    expect(ids("Alt")).toEqual([]);
    expect(ids("Event")).toEqual([]);
  });
});
