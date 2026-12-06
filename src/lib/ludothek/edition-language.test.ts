import { describe, expect, it } from "vitest";
import { editionFlagCountry, groupDisplayLanguage } from "./edition-language";

describe("editionFlagCountry", () => {
  it("returns null for German editions", () => {
    expect(editionFlagCountry(["German"])).toBeNull();
    expect(editionFlagCountry(["English", "German"])).toBeNull();
  });

  it("returns null when the edition language is unknown or has no flag", () => {
    expect(editionFlagCountry([])).toBeNull();
    expect(editionFlagCountry(["Klingon"])).toBeNull();
  });

  it("maps a foreign edition to its country, case-insensitively", () => {
    expect(editionFlagCountry(["English"])).toBe("GB");
    expect(editionFlagCountry(["french"])).toBe("FR");
  });

  it("uses the first language that has a flag", () => {
    expect(editionFlagCountry(["Latin", "Dutch"])).toBe("NL");
  });
});

describe("Angezeigte Sprache (#1063)", () => {
  const LANGUAGES = ["German", "French", "English"];

  it("lets a valid choice decide the flag", () => {
    expect(editionFlagCountry(LANGUAGES, "French")).toBe("FR");
    expect(editionFlagCountry(["English", "French"], "French")).toBe("FR");
    expect(editionFlagCountry(LANGUAGES, "German")).toBeNull();
  });

  it("ignores a choice that does not fit the edition", () => {
    expect(editionFlagCountry(["English", "French"], "Polish")).toBe("GB");
  });

  it("prefers German over other choices, else takes the first", () => {
    const french = { editionLanguages: LANGUAGES, displayLanguage: "French" };
    const english = { editionLanguages: LANGUAGES, displayLanguage: "English" };
    expect(groupDisplayLanguage([french, english])).toBe("French");
    expect(
      groupDisplayLanguage([french, { editionLanguages: ["German"] }]),
    ).toBe("German");
    expect(
      groupDisplayLanguage([{ editionLanguages: ["Polish"] }, french]),
    ).toBe("French");
  });

  it("stays automatic while no copy has a choice", () => {
    expect(groupDisplayLanguage([{ editionLanguages: LANGUAGES }])).toBeNull();
  });
});
