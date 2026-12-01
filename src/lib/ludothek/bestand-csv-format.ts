import { escapeCsvField } from "@/lib/utils/csv";

/** The only columns the Bestands-Export ever contains (#198, Format #899). */
export const BESTAND_CSV_COLUMNS = [
  "Inventarnummer",
  "Spielename",
  "Datum letzte Prüfung",
  "Letzte Bemerkung der Prüfung",
  "Aktueller Ort",
  "Ausgeliehen von",
  "Ausgeliehen am",
  "Wert des Exemplars",
  "Letzte Einlagerung",
] as const;

/** One row shaped for the CSV export — already formatted text, `null` = leer. */
export type BestandCsvRow = {
  inventoryNumber: number | null;
  title: string;
  lastCheckedAt: string | null;
  lastCheckNote: string | null;
  location: string;
  loanedBy: string | null;
  loanedAt: string | null;
  value: string | null;
  lastStoredAt: string | null;
};

function csvCell(value: string | number | null) {
  return escapeCsvField(value ?? "", ";");
}

/**
 * Pure and unit-testable on purpose — kept out of `bestand-csv.ts` because a
 * `"use server"` file may only export async functions (Next.js Server
 * Actions), and this one deliberately isn't one.
 */
export function buildBestandCsv(rows: BestandCsvRow[]): string {
  const lines = rows.map((row) =>
    [
      row.inventoryNumber,
      row.title,
      row.lastCheckedAt,
      row.lastCheckNote,
      row.location,
      row.loanedBy,
      row.loanedAt,
      row.value,
      row.lastStoredAt,
    ]
      .map(csvCell)
      .join(";"),
  );
  return [BESTAND_CSV_COLUMNS.join(";"), ...lines].join("\r\n");
}
