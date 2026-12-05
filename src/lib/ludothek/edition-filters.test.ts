import { describe, expect, it } from "vitest";
import {
  editionFilterOptions,
  matchesEditionFilter,
  NO_EDITION_FILTER,
} from "./edition-filters";

const EDITIONS = [
  { languages: ["German"], publishers: ["Amigo"] },
  { languages: ["English", "French"], publishers: ["Asmodee"] },
  { languages: ["German"], publishers: ["Asmodee"] },
];

describe("editionFilterOptions (#1060)", () => {
  it("lists every value once, sorted", () => {
    expect(editionFilterOptions(EDITIONS, NO_EDITION_FILTER)).toEqual({
      languages: ["English", "French", "German"],
      publishers: ["Amigo", "Asmodee"],
    });
  });

  it("narrows each list by the other filter only", () => {
    expect(
      editionFilterOptions(EDITIONS, { language: "English", publisher: "" }),
    ).toEqual({
      languages: ["English", "French", "German"],
      publishers: ["Asmodee"],
    });
    expect(
      editionFilterOptions(EDITIONS, { language: "", publisher: "Amigo" }),
    ).toEqual({ languages: ["German"], publishers: ["Amigo", "Asmodee"] });
  });
});

describe("matchesEditionFilter", () => {
  it("needs both filters to match", () => {
    const filter = { language: "German", publisher: "Asmodee" };
    expect(EDITIONS.map((e) => matchesEditionFilter(e, filter))).toEqual([
      false,
      false,
      true,
    ]);
  });
});
