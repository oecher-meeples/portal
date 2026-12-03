import { escapeCsvField } from "@/lib/utils/csv";

/** Spalten des Schichtplan-CSV-Exports (#296, #917: mit Datum). */
export const SHIFT_PLAN_CSV_COLUMNS = [
  "Datum",
  "Rolle",
  "Von",
  "Bis",
  "Person",
  "Status",
] as const;

export type ShiftPlanCsvRow = {
  dayId: string;
  /** Tag (UTC-Mitternacht) — Datumsspalte und Dateiname. */
  date: Date;
  role: string;
  from: string;
  to: string;
  person: string;
  confirmed: boolean;
};

export type ShiftPlanCsvFile = {
  filename: string;
  csv: string;
  rowCount: number;
};

/** "04.12.2026" aus einem Tageswert (UTC-Mitternacht), zeitzonenunabhängig. */
function germanDate(date: Date): string {
  const [year, month, day] = date.toISOString().slice(0, 10).split("-");
  return `${day}.${month}.${year}`;
}

function csvLine(row: ShiftPlanCsvRow): string {
  return [
    germanDate(row.date),
    row.role,
    row.from,
    row.to,
    row.person,
    row.confirmed ? "bestätigt" : "offen",
  ]
    .map((value) => escapeCsvField(value, ";"))
    .join(";");
}

function toCsv(rows: ShiftPlanCsvRow[]): string {
  return [SHIFT_PLAN_CSV_COLUMNS.join(";"), ...rows.map(csvLine)].join("\r\n");
}

/** Eine Datei mit allen gewählten Tagen oder (`perDay`) je Tag eine Datei
 * (#917). Die Zeilen müssen bereits in Lesereihenfolge (Tag, Rolle, Beginn)
 * vorliegen. Tage ohne Buchungen liefern bei `perDay` eine Datei nur mit Kopf. */
export function buildShiftPlanCsvFiles(
  days: { id: string; date: Date }[],
  rows: ShiftPlanCsvRow[],
  perDay: boolean,
): ShiftPlanCsvFile[] {
  const dayStamp = (date: Date) => date.toISOString().slice(0, 10);
  if (!perDay) {
    const name =
      days.length === 1
        ? `schichtplan-${dayStamp(days[0].date)}.csv`
        : "schichtplan.csv";
    return [{ filename: name, csv: toCsv(rows), rowCount: rows.length }];
  }
  return days.map((day) => {
    const dayRows = rows.filter((row) => row.dayId === day.id);
    return {
      filename: `schichtplan-${dayStamp(day.date)}.csv`,
      csv: toCsv(dayRows),
      rowCount: dayRows.length,
    };
  });
}

/** Nur Tage des Events und nur gewählte Tage, in Event-Reihenfolge — IDs
 * fremder Events werden ignoriert (#917). */
export function selectExportDays<T extends { id: string }>(
  eventDays: T[],
  requestedDayIds: string[],
): T[] {
  const wanted = new Set(requestedDayIds);
  return eventDays.filter((day) => wanted.has(day.id));
}
