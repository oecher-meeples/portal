import { describe, expect, it } from "vitest";
import {
  higherExplainerLevel,
  leftoverTitleNames,
  mergeTitleCounters,
  pickSurvivor,
  planFieldMerge,
  resolveMergedFields,
  type MergeFieldValues,
  type MergeTitleRecord,
} from "./board-game-merge-plan";

const EMPTY: MergeFieldValues = {
  title: "",
  secondaryTitle: null,
  bggId: null,
  kind: "BOARDGAME",
  minPlayers: null,
  maxPlayers: null,
  playTimeMinutes: null,
  weight: null,
  averageRating: null,
  imageUrl: null,
  description: null,
  explainerVideoUrl: null,
  languageDependence: null,
  yearPublished: null,
  notes: null,
};

function title(values: Partial<MergeFieldValues> = {}): MergeFieldValues {
  return { ...EMPTY, title: "Carcassonne", ...values };
}

function record(values: Partial<MergeTitleRecord> = {}): MergeTitleRecord {
  return {
    ...title(),
    id: "t",
    traits: [],
    explainerWanted: false,
    loanCount: 0,
    lastLoanedAt: null,
    loansByWeekday: [0, 0, 0, 0, 0, 0, 0],
    ...values,
  };
}

describe("pickSurvivor (#891)", () => {
  const opened = (count: number) => ({
    id: "opened",
    inventoriedCopyCount: count,
  });
  const other = (count: number) => ({
    id: "other",
    inventoriedCopyCount: count,
  });

  it.each([
    ["only the other title has inventoried copies", 0, 1, "other"],
    ["only the opened title has inventoried copies", 2, 0, "opened"],
    ["the other title has more", 1, 3, "other"],
    ["the opened title has more", 3, 1, "opened"],
    ["both have the same number", 2, 2, "opened"],
    ["neither has one", 0, 0, "opened"],
  ])("keeps the right title when %s", (_label, a, b, survivorId) => {
    expect(pickSurvivor(opened(a), other(b)).survivorId).toBe(survivorId);
  });
});

describe("planFieldMerge (#891)", () => {
  it("fills empty fields from the other title and ignores equal ones", () => {
    const plan = planFieldMerge(
      title({ minPlayers: 2, imageUrl: "" }),
      title({ minPlayers: 2, imageUrl: "x.jpg", bggId: 123 }),
    );

    expect(plan.autoFilled.sort()).toEqual(["bggId", "imageUrl"]);
    expect(plan.conflicts).toEqual([]);
  });

  it("reports two different filled values as a conflict, bggId included", () => {
    const plan = planFieldMerge(
      title({ bggId: 1, title: "Carcassonne" }),
      title({ bggId: 2, title: "Carcassonne (DE)" }),
    );

    expect(plan.conflicts).toEqual([
      { field: "title", survivor: "Carcassonne", dropped: "Carcassonne (DE)" },
      { field: "bggId", survivor: 1, dropped: 2 },
    ]);
  });

  it("treats a different kind as a conflict — it has no empty value", () => {
    expect(
      planFieldMerge(title(), title({ kind: "BOARDGAME_EXPANSION" })).conflicts,
    ).toEqual([
      { field: "kind", survivor: "BOARDGAME", dropped: "BOARDGAME_EXPANSION" },
    ]);
  });
});

describe("resolveMergedFields (#891)", () => {
  const survivor = title({ bggId: 1, weight: null });
  const dropped = title({ bggId: 2, weight: 2.5 });

  it("refuses while a conflict is undecided", () => {
    expect(resolveMergedFields(survivor, dropped, {})).toEqual({
      missing: ["bggId"],
    });
  });

  it("applies the choices and the auto-filled values", () => {
    const result = resolveMergedFields(survivor, dropped, { bggId: "dropped" });

    expect(result).toEqual({
      values: { ...survivor, bggId: 2, weight: 2.5 },
    });
  });

  it("returns only the field values, even for a whole record", () => {
    const result = resolveMergedFields(record(), record(), {});

    expect("values" in result && Object.keys(result.values)).not.toContain(
      "loanCount",
    );
  });
});

describe("mergeTitleCounters (#891)", () => {
  it("sums the loan statistics, keeps the newer date and ORs the flag", () => {
    const merged = mergeTitleCounters(
      record({
        loanCount: 2,
        lastLoanedAt: new Date("2026-01-01"),
        loansByWeekday: [1, 0, 0, 0, 0, 0, 1],
        traits: ["CAMPAIGN"],
      }),
      record({
        loanCount: 3,
        lastLoanedAt: new Date("2026-03-01"),
        loansByWeekday: [0, 1, 0, 0, 0, 0, 2],
        explainerWanted: true,
        traits: ["CAMPAIGN", "LEGACY"],
      }),
    );

    expect(merged).toEqual({
      loanCount: 5,
      lastLoanedAt: new Date("2026-03-01"),
      loansByWeekday: [1, 1, 0, 0, 0, 0, 3],
      explainerWanted: true,
      traits: ["CAMPAIGN", "LEGACY"],
    });
  });

  it("keeps an empty date empty", () => {
    expect(mergeTitleCounters(record(), record()).lastLoanedAt).toBeNull();
  });
});

describe("leftoverTitleNames (#891)", () => {
  it("keeps names that are neither title nor secondary title", () => {
    expect(
      leftoverTitleNames(
        title({ title: "Carcassonne" }),
        title({ title: "Carcassonne (DE)", secondaryTitle: "carcassonne" }),
        title({ title: "Carcassonne" }),
      ),
    ).toEqual(["Carcassonne (DE)"]);
  });
});

describe("higherExplainerLevel (#891)", () => {
  it("picks the more experienced level", () => {
    expect(higherExplainerLevel("WITH_MANUAL", "BY_HEART")).toBe("BY_HEART");
    expect(higherExplainerLevel("BY_HEART", "WITHOUT_MANUAL")).toBe("BY_HEART");
  });
});
