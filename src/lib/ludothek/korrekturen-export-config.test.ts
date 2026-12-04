// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { BESTAND_EXPORT_STORAGE_KEY } from "./bestand-export-config";
import {
  DEFAULT_CRITERIA,
  KORREKTUREN_COLUMN_BY_KEY,
  KORREKTUREN_EXPORT_STORAGE_KEY,
  defaultKorrekturenExportConfig,
  normalizeKorrekturenExportConfig,
  readStoredKorrekturenExportConfig,
  storeKorrekturenExportConfig,
  withCriteria,
  withSortBy,
} from "./korrekturen-export-config";

const base = defaultKorrekturenExportConfig();

beforeEach(() => window.localStorage.clear());

describe("korrekturen-export-config (#1025)", () => {
  it("starts with the six default gaps and nine default columns", () => {
    expect(DEFAULT_CRITERIA).toEqual([
      "bggId",
      "ean",
      "inventoryNumber",
      "version",
      "language",
      "location",
    ]);
    expect(
      base.columns.map((key) => KORREKTUREN_COLUMN_BY_KEY.get(key)!.label),
    ).toEqual([
      "Inventarnummer",
      "Spielname",
      "BGG-ID",
      "EAN",
      "Edition/Version",
      "Regelheft-Sprache(n)",
      "Aktueller Ort",
      "Verantwortliche Person",
      "Link zur Portalseite",
    ]);
    expect(base.sortBy).toBe("title");
  });

  it("appends the column of a newly enabled gap", () => {
    const config = withCriteria(base, [...base.criteria, "value"]);

    expect(config.criteria).toContain("value");
    expect(config.columns.at(-1)).toBe("value");
  });

  it("does not bring back a removed column of an already enabled gap", () => {
    const without = {
      ...base,
      columns: base.columns.filter((key) => key !== "eans"),
    };

    const config = withCriteria(without, [...without.criteria, "value"]);

    expect(config.columns).not.toContain("eans");
  });

  it("drops header sorts when the sort field changes", () => {
    const sorted = {
      ...base,
      sort: [{ key: "title" as const, dir: "desc" as const }],
    };

    expect(withSortBy(sorted, "responsible")).toMatchObject({
      sortBy: "responsible",
      sort: [],
    });
  });

  it("falls back to the default for unknown values", () => {
    expect(normalizeKorrekturenExportConfig(null)).toEqual(base);
    expect(
      normalizeKorrekturenExportConfig({
        columns: ["title", "image"],
        criteria: ["image", "ean"],
        filters: { status: ["DEINVENTARISED"], art: "x" },
        sortBy: "value",
        sort: [{ key: "bggId", dir: "asc" }],
      }),
    ).toMatchObject({
      columns: ["title"],
      criteria: ["ean"],
      filters: { status: [], art: "alle" },
      sortBy: "title",
      sort: [],
    });
  });

  it("stores under its own key and ignores broken or empty values", () => {
    storeKorrekturenExportConfig({ ...base, sortBy: "inventoryNumber" });

    expect(readStoredKorrekturenExportConfig().sortBy).toBe("inventoryNumber");
    expect(window.localStorage.getItem(BESTAND_EXPORT_STORAGE_KEY)).toBeNull();

    window.localStorage.setItem(KORREKTUREN_EXPORT_STORAGE_KEY, "{kaputt");
    expect(readStoredKorrekturenExportConfig()).toEqual(base);

    storeKorrekturenExportConfig({ ...base, criteria: [] });
    expect(readStoredKorrekturenExportConfig()).toEqual(base);
  });
});
