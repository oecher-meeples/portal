// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BESTAND_EXPORT_STORAGE_KEY,
  DEFAULT_EXPORT_COLUMNS,
  defaultBestandExportConfig,
  normalizeBestandExportConfig,
  readStoredBestandExportConfig,
  storeBestandExportConfig,
} from "./bestand-export-config";

describe("normalizeBestandExportConfig (#905)", () => {
  it("falls back to the default for anything that is not an object", () => {
    for (const input of [null, undefined, "x", 3, []]) {
      expect(normalizeBestandExportConfig(input)).toEqual(
        defaultBestandExportConfig(),
      );
    }
  });

  it("defaults to the nine columns of #899 without deinventarised copies", () => {
    const config = defaultBestandExportConfig();

    expect(config.columns).toEqual(DEFAULT_EXPORT_COLUMNS);
    expect(config.columns).toHaveLength(9);
    expect(config.filters.status).toEqual(["ACTIVE", "MAINTENANCE"]);
    expect(config.sort).toEqual([]);
  });

  it("drops unknown and duplicate columns and keeps the order", () => {
    const config = normalizeBestandExportConfig({
      columns: ["title", "gibtsNicht", "inventoryNumber", "title"],
    });

    expect(config.columns).toEqual(["title", "inventoryNumber"]);
  });

  it("allows an empty column list (dialog mid-selection)", () => {
    expect(normalizeBestandExportConfig({ columns: [] }).columns).toEqual([]);
  });

  it("keeps only valid sorts on selected columns, one per column", () => {
    const config = normalizeBestandExportConfig({
      columns: ["title", "value"],
      sort: [
        { key: "value", dir: "desc" },
        { key: "value", dir: "asc" },
        { key: "bggId", dir: "asc" },
        { key: "title", dir: "sideways" },
        { key: "title", dir: "asc" },
      ],
    });

    expect(config.sort).toEqual([
      { key: "value", dir: "desc" },
      { key: "title", dir: "asc" },
    ]);
  });

  it("resets unknown cycle states to 'alle' and keeps known ones", () => {
    const config = normalizeBestandExportConfig({
      filters: { cycles: { ean: "ohne", bggId: "vielleicht" } },
    });

    expect(config.filters.cycles.ean).toBe("ohne");
    expect(config.filters.cycles.bggId).toBe("alle");
    expect(config.filters.cycles.art).toBe("alle");
  });

  it("filters invalid status, zustand and location ids", () => {
    const config = normalizeBestandExportConfig({
      filters: {
        status: ["DEINVENTARISED", "KAPUTT"],
        zustand: ["ausgeliehen", "wartung"],
        standort: { memberIds: ["m-1", 5, ""], unitIds: "u-1" },
      },
    });

    expect(config.filters.status).toEqual(["DEINVENTARISED"]);
    expect(config.filters.zustand).toEqual(["ausgeliehen"]);
    expect(config.filters.standort).toEqual({
      memberIds: ["m-1"],
      unitIds: [],
    });
  });
});

describe("stored configuration (#905)", () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("returns the default when nothing is stored", () => {
    expect(readStoredBestandExportConfig()).toEqual(
      defaultBestandExportConfig(),
    );
  });

  it("round-trips a stored configuration", () => {
    const config = {
      ...defaultBestandExportConfig(),
      columns: ["title" as const, "bggId" as const],
      sort: [{ key: "bggId" as const, dir: "desc" as const }],
    };

    storeBestandExportConfig(config);

    expect(readStoredBestandExportConfig()).toEqual(config);
  });

  it("falls back to the default on broken JSON or an empty column list", () => {
    window.localStorage.setItem(BESTAND_EXPORT_STORAGE_KEY, "{kaputt");
    expect(readStoredBestandExportConfig()).toEqual(
      defaultBestandExportConfig(),
    );

    window.localStorage.setItem(
      BESTAND_EXPORT_STORAGE_KEY,
      JSON.stringify({ columns: [] }),
    );
    expect(readStoredBestandExportConfig()).toEqual(
      defaultBestandExportConfig(),
    );
  });

  it("does not throw when the storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(readStoredBestandExportConfig()).toEqual(
      defaultBestandExportConfig(),
    );
    expect(() =>
      storeBestandExportConfig(defaultBestandExportConfig()),
    ).not.toThrow();
  });
});
