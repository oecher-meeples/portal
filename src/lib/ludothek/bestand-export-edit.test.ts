import { describe, expect, it } from "vitest";
import { defaultBestandExportConfig } from "./bestand-export-config";
import {
  cycleSort,
  moveColumn,
  selectAllColumns,
  selectDefaultColumns,
  selectNoColumns,
  toggleColumn,
  toggleValue,
} from "./bestand-export-edit";
import { EXPORT_COLUMNS } from "./bestand-export-config";

const base = defaultBestandExportConfig();

describe("bestand-export-edit (#905)", () => {
  it("appends a newly checked column and keeps the others in place", () => {
    const config = toggleColumn(base, "bggId");

    expect(config.columns.slice(0, 9)).toEqual(base.columns);
    expect(config.columns[9]).toBe("bggId");
  });

  it("unchecking a column also drops its sort", () => {
    const sorted = {
      ...base,
      sort: [{ key: "value" as const, dir: "asc" as const }],
    };

    const config = toggleColumn(sorted, "value");

    expect(config.columns).not.toContain("value");
    expect(config.sort).toEqual([]);
  });

  it("selects all, default and no columns", () => {
    expect(selectAllColumns(base).columns).toHaveLength(EXPORT_COLUMNS.length);
    expect(selectAllColumns(base).columns.slice(0, 9)).toEqual(base.columns);
    expect(selectNoColumns(base).columns).toEqual([]);
    expect(selectDefaultColumns(selectNoColumns(base)).columns).toEqual(
      base.columns,
    );
  });

  it("moves a column to the place of another one", () => {
    const config = moveColumn(base, "title", "inventoryNumber");

    expect(config.columns.slice(0, 3)).toEqual([
      "title",
      "inventoryNumber",
      "lastCheckedAt",
    ]);
    expect(moveColumn(base, "title", "title")).toBe(base);
    expect(moveColumn(base, "title", "bggId")).toBe(base);
  });

  it("cycles a sort asc, desc, off and keeps the click order", () => {
    const first = cycleSort(base, "value");
    const second = cycleSort(first, "title");
    const desc = cycleSort(second, "value");
    const off = cycleSort(desc, "value");

    expect(first.sort).toEqual([{ key: "value", dir: "asc" }]);
    expect(second.sort.map((s) => s.key)).toEqual(["value", "title"]);
    expect(desc.sort[0]).toEqual({ key: "value", dir: "desc" });
    expect(off.sort).toEqual([{ key: "title", dir: "asc" }]);
  });

  it("toggles a value in a list", () => {
    expect(toggleValue(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleValue(["a", "b"], "a")).toEqual(["b"]);
  });
});
