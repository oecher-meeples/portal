import { describe, expect, it } from "vitest";
import {
  filterCorrectionRows,
  isIncomplete,
  type CorrectionFilter,
  type CorrectionMode,
} from "./title-correction-filters";
import type { CorrectionRow } from "./title-corrections";
import { correctionCopy, correctionRow } from "./title-corrections.fixtures";

const ids = (
  rows: ReturnType<typeof correctionRow>[],
  filter: Partial<CorrectionFilter>,
) =>
  filterCorrectionRows(rows, {
    search: "",
    sources: ["club", "private", "none"],
    mode: "all",
    ...filter,
  }).map((row) => row.id);

describe("isIncomplete (#1010)", () => {
  it("lässt einen vollständigen Titel durch", () => {
    expect(isIncomplete(correctionRow())).toBe(false);
  });

  it.each([
    ["ohne BGG-ID", { bggId: null }],
    ["ohne EAN", { eans: [] }],
    ["ohne Bild", { imageUrl: null }],
    ["ohne Version", { copies: [correctionCopy({ versionId: null })] }],
    ["ohne Sprache", { copies: [correctionCopy({ ruleBookLanguages: [] })] }],
    [
      "ohne Inventarnummer",
      { copies: [correctionCopy({ inventoryNumber: null })] },
    ],
  ])("erkennt einen Titel %s", (_, overrides) => {
    expect(isIncomplete(correctionRow(overrides))).toBe(true);
  });

  it("ignoriert private Exemplare ohne Version", () => {
    const row = correctionRow({
      copies: [],
      privateCopies: [{ id: "p", privateInventoryNumber: 1, versionId: null }],
    });
    expect(isIncomplete(row)).toBe(false);
  });
});

describe("filterCorrectionRows (#1010)", () => {
  const club = correctionRow({ id: "club" });
  const privateOnly = correctionRow({
    id: "private",
    copies: [],
    privateCopies: [{ id: "p", privateInventoryNumber: 1, versionId: null }],
  });
  const none = correctionRow({ id: "none", copies: [] });
  const rows = [club, privateOnly, none];

  it("kombiniert mehrere Bestandsfilter", () => {
    expect(ids(rows, { sources: ["club"] })).toEqual(["club"]);
    expect(ids(rows, { sources: ["private", "none"] })).toEqual([
      "private",
      "none",
    ]);
    expect(ids(rows, { sources: [] })).toEqual([]);
  });

  it.each([
    ["noBggId", { bggId: null }],
    ["noEan", { eans: [] }],
    ["noImage", { imageUrl: null }],
    ["copyWithoutVersion", { copies: [correctionCopy({ versionId: null })] }],
    [
      "copyWithoutLanguage",
      { copies: [correctionCopy({ ruleBookLanguages: [] })] },
    ],
  ] satisfies [CorrectionMode, Partial<CorrectionRow>][])(
    "filtert nach %s",
    (mode, overrides) => {
      const missing = correctionRow({ id: "missing", ...overrides });
      expect(ids([club, missing], { mode })).toEqual(["missing"]);
    },
  );

  it.each(["carc", "burg", "château"])(
    "sucht in Titel, Sekundär- und Alternativtitel (%s)",
    (search) => {
      const hit = correctionRow({
        id: "hit",
        title: "Carcassonne",
        secondaryTitle: "Die Burg",
        alternateNames: ["Le Château"],
      });
      expect(ids([club, hit], { search })).toEqual(["hit"]);
    },
  );
});
