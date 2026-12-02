import { describe, expect, it } from "vitest";
import {
  SHIFT_PLAN_CSV_COLUMNS,
  buildShiftPlanCsvFiles,
  selectExportDays,
  type ShiftPlanCsvRow,
} from "./shift-plan-csv";

const d1 = { id: "d1", date: new Date("2026-12-04T00:00:00Z") };
const d2 = { id: "d2", date: new Date("2026-12-05T00:00:00Z") };
const row = (dayId: string, date: Date, person: string): ShiftPlanCsvRow => ({
  dayId,
  date,
  role: "Theke",
  from: "10:00",
  to: "12:00",
  person,
  confirmed: person === "Alex",
});
const rows = [row("d1", d1.date, "Alex"), row("d2", d2.date, "Sam")];

describe("buildShiftPlanCsvFiles (#917)", () => {
  it("puts all chosen days into one file with a Datum column", () => {
    const [file, ...rest] = buildShiftPlanCsvFiles([d1, d2], rows, false);

    expect(rest).toEqual([]);
    expect(file.filename).toBe("schichtplan.csv");
    const lines = file.csv.split("\r\n");
    expect(lines[0]).toBe(SHIFT_PLAN_CSV_COLUMNS.join(";"));
    expect(lines[0].startsWith("Datum;")).toBe(true);
    expect(lines[1]).toBe("04.12.2026;Theke;10:00;12:00;Alex;bestätigt");
    expect(lines[2]).toContain("05.12.2026");
    expect(file.rowCount).toBe(2);
  });

  it("names a single-day export after the day", () => {
    const [file] = buildShiftPlanCsvFiles([d1], [rows[0]], false);

    expect(file.filename).toBe("schichtplan-2026-12-04.csv");
  });

  it("creates one file per chosen day when asked to", () => {
    const files = buildShiftPlanCsvFiles([d1, d2], rows, true);

    expect(files.map((f) => f.filename)).toEqual([
      "schichtplan-2026-12-04.csv",
      "schichtplan-2026-12-05.csv",
    ]);
    expect(files.map((f) => f.rowCount)).toEqual([1, 1]);
    expect(files[0].csv).not.toContain("Sam");
  });

  it("keeps a header-only file for a day without bookings", () => {
    const [file] = buildShiftPlanCsvFiles([d1], [], true);

    expect(file.csv).toBe(SHIFT_PLAN_CSV_COLUMNS.join(";"));
  });
});

describe("selectExportDays", () => {
  it("keeps event order and ignores foreign ids", () => {
    expect(
      selectExportDays([d1, d2], ["d2", "foreign", "d1"]).map((d) => d.id),
    ).toEqual(["d1", "d2"]);
    expect(selectExportDays([d1, d2], [])).toEqual([]);
  });
});
