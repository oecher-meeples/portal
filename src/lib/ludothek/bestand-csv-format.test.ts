import { describe, expect, it } from "vitest";
import {
  BESTAND_CSV_COLUMNS,
  buildBestandCsv,
  type BestandCsvRow,
} from "./bestand-csv-format";

function row(overrides: Partial<BestandCsvRow> = {}): BestandCsvRow {
  return {
    inventoryNumber: 7,
    title: "Catan",
    lastCheckedAt: "01.10.2026",
    lastCheckNote: null,
    location: "Regal 1",
    loanedBy: null,
    loanedAt: null,
    value: "29,99 €",
    lastStoredAt: "02.09.2026",
    ...overrides,
  };
}

describe("buildBestandCsv", () => {
  it("contains exactly the nine defined columns in order (#899)", () => {
    const csv = buildBestandCsv([]);
    expect(csv).toBe(
      "Inventarnummer;Spielename;Datum letzte Prüfung;Letzte Bemerkung der Prüfung;Aktueller Ort;Ausgeliehen von;Ausgeliehen am;Wert des Exemplars;Letzte Einlagerung",
    );
    expect(BESTAND_CSV_COLUMNS).toHaveLength(9);
  });

  it("writes empty cells for missing values", () => {
    const csv = buildBestandCsv([row()]);
    expect(csv.split("\r\n")[1]).toBe(
      "7;Catan;01.10.2026;;Regal 1;;;29,99 €;02.09.2026",
    );
  });

  it("escapes fields containing the delimiter or a line break", () => {
    const csv = buildBestandCsv([
      row({
        title: "Feuerland; Sonderedition",
        lastCheckNote: "Ecke eingedrückt\nKarte fehlt",
      }),
    ]);
    expect(csv.split("\r\n")[1]).toBe(
      '7;"Feuerland; Sonderedition";01.10.2026;"Ecke eingedrückt\nKarte fehlt";Regal 1;;;29,99 €;02.09.2026',
    );
  });
});
