import { describe, expect, it } from "vitest";
import { buildBestandCsv } from "./bestand-csv-format";
import { DEFAULT_EXPORT_COLUMNS } from "./bestand-export-config";
import type { ExportCell } from "./bestand-export-sort";

const cell = (value: string | null): ExportCell => ({
  raw: value,
  text: value ?? "",
});

describe("buildBestandCsv", () => {
  it("writes the default columns in the format of #899", () => {
    expect(buildBestandCsv(DEFAULT_EXPORT_COLUMNS, [])).toBe(
      "Inventarnummer;Spielname;Datum letzte Prüfung;Letzte Bemerkung der Prüfung;Aktueller Ort;Ausgeliehen von;Ausgeliehen am;Wert des Exemplars;Letzte Einlagerung",
    );
  });

  it("follows the given column order and writes empty cells for missing values", () => {
    const csv = buildBestandCsv(
      ["title", "bggId", "inventoryNumber"],
      [[cell("Catan"), cell(null), cell("7")]],
    );

    expect(csv.split("\r\n")).toEqual([
      "Spielname;BGG-ID;Inventarnummer",
      "Catan;;7",
    ]);
  });

  it("escapes fields containing the delimiter or a line break", () => {
    const csv = buildBestandCsv(
      ["title", "condition"],
      [[cell("Spiel; mit Strichpunkt"), cell('Zeile 1\nZeile "2"')]],
    );

    expect(csv.split("\r\n")[1]).toBe(
      '"Spiel; mit Strichpunkt";"Zeile 1\nZeile ""2"""',
    );
  });
});
