import { describe, expect, it } from "vitest";
import { sortExportRows, type ExportCell } from "./bestand-export-sort";
import type { ExportColumnKey } from "./bestand-export-config";

const text = (value: string | null): ExportCell => ({
  raw: value,
  text: value ?? "",
});
const num = (value: number | null): ExportCell => ({
  raw: value,
  text: value === null ? "" : String(value),
});

const rows = [
  [text("Catan"), num(3499)],
  [text("azul"), num(null)],
  [text("Dixit"), num(1999)],
  [text("Carcassonne"), num(1999)],
];
const columns: ExportColumnKey[] = ["title", "value"];

const titles = (sorted: ExportCell[][]) => sorted.map((row) => row[0]!.text);

describe("sortExportRows (#905)", () => {
  it("keeps the order without a sort", () => {
    expect(sortExportRows(rows, columns, [])).toBe(rows);
  });

  it("sorts text with German collation, ignoring case", () => {
    const sorted = sortExportRows(rows, columns, [
      { key: "title", dir: "asc" },
    ]);

    expect(titles(sorted)).toEqual(["azul", "Carcassonne", "Catan", "Dixit"]);
  });

  it("sorts numbers numerically and puts empty values last in both directions", () => {
    const asc = sortExportRows(rows, columns, [{ key: "value", dir: "asc" }]);
    const desc = sortExportRows(rows, columns, [{ key: "value", dir: "desc" }]);

    expect(titles(asc)).toEqual(["Dixit", "Carcassonne", "Catan", "azul"]);
    expect(titles(desc)).toEqual(["Catan", "Dixit", "Carcassonne", "azul"]);
  });

  it("uses later sorts as tie-breakers in click order", () => {
    const sorted = sortExportRows(rows, columns, [
      { key: "value", dir: "asc" },
      { key: "title", dir: "desc" },
    ]);

    expect(titles(sorted)).toEqual(["Dixit", "Carcassonne", "Catan", "azul"]);
  });

  it("ignores a sort on a column that is not exported", () => {
    expect(
      sortExportRows(rows, ["title"], [{ key: "value", dir: "asc" }]),
    ).toBe(rows);
  });
});
