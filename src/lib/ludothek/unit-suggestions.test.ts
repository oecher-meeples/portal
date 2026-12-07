import { describe, expect, it } from "vitest";
import {
  matchesUnitOption,
  unitMoveTargets,
  unitSuggestions,
} from "./unit-suggestions";

const unit = (
  id: string,
  parentUnitId: string | null,
  over: Record<string, unknown> = {},
) => ({
  id,
  code: `OM-E-${id}`,
  label: id,
  parentUnitId,
  retired: false,
  ...over,
});

const UNITS = [
  unit("Keller", null),
  unit("Regal 5", "Keller"),
  unit("Fach 3", "Regal 5", { aliases: ["OM-BOX-0007"] }),
  unit("Alt", null, { retired: true }),
  unit("Event", null, { event: true }),
];

describe("unitSuggestions (#1121)", () => {
  it("shows the full path and the code", () => {
    expect(unitSuggestions(UNITS).map((s) => s.label)).toEqual([
      "Keller · OM-E-Keller",
      "Keller → Regal 5 · OM-E-Regal 5",
      "Keller → Regal 5 → Fach 3 · OM-E-Fach 3",
    ]);
  });

  it("keeps own label, code and aliases for the search", () => {
    expect(unitSuggestions(UNITS)[2]).toMatchObject({
      ownLabel: "Fach 3",
      code: "OM-E-Fach 3",
      aliases: ["OM-BOX-0007"],
    });
  });

  it("drops locked targets for units and closed ones for games (#1113)", () => {
    const flagged = [
      unit("tresor", null, { locked: true }),
      unit("deko", null, { acceptsGames: false }),
    ];
    const ids = (cargo: { units: boolean; games: boolean }) =>
      unitSuggestions(flagged, { cargo }).map((s) => s.id);

    expect(ids({ units: true, games: false })).toEqual(["deko"]);
    expect(ids({ units: false, games: true })).toEqual(["tresor"]);
  });
});

describe("unitMoveTargets (#1031)", () => {
  it("excludes the unit itself, its contents and retired units", () => {
    expect(unitMoveTargets("Regal 5", UNITS).map((s) => s.id)).toEqual([
      "Keller",
    ]);
  });
});

describe("matchesUnitOption (#1121)", () => {
  const [keller, regal, fach] = unitSuggestions([
    unit("Keller", null),
    unit("Regal 5", "Keller"),
    {
      ...unit("Fach 3", "Regal 5"),
      code: "OM-E-0003",
      aliases: ["OM-BOX-0007"],
    },
  ]);

  it("searches only the lowest level, not the path", () => {
    expect(matchesUnitOption(keller, "keller", false)).toBe(true);
    expect(matchesUnitOption(regal, "keller", false)).toBe(false);
    expect(matchesUnitOption(fach, "keller", false)).toBe(false);
  });

  it.each(["0003", "3", "e-0003", "OM-E-0003"])(
    "finds the code %s with the prefix optional",
    (query) => {
      expect(matchesUnitOption(fach, query, false)).toBe(true);
    },
  );

  it("searches the aliases only after „Aliase laden“", () => {
    expect(matchesUnitOption(fach, "box-0007", false)).toBe(false);
    expect(matchesUnitOption(fach, "box-0007", true)).toBe(true);
  });

  it("matches options without code by their label", () => {
    const option = { label: "Keine übergeordnete Einheit" };
    expect(matchesUnitOption(option, "keine", false)).toBe(true);
    expect(matchesUnitOption(option, "0003", true)).toBe(false);
  });
});
