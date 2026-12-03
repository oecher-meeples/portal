import { escapeCsvField } from "@/lib/utils/csv";
import {
  EXPORT_COLUMN_BY_KEY,
  type ExportColumnKey,
} from "@/lib/ludothek/bestand-export-config";
import type { ExportCell } from "@/lib/ludothek/bestand-export-sort";

/** Überschrift der Spalte, wie sie in der CSV und der Vorschau steht. */
export function exportColumnLabel(key: ExportColumnKey): string {
  return EXPORT_COLUMN_BY_KEY.get(key)?.label ?? key;
}

/**
 * Pure and unit-testable on purpose — kept out of `bestand-csv.ts` because a
 * `"use server"` file may only export async functions (Next.js Server
 * Actions), and this one deliberately isn't one. Spalten und Reihenfolge
 * bestimmt die Export-Konfiguration (#905).
 */
export function buildBestandCsv(
  columns: ExportColumnKey[],
  rows: ExportCell[][],
): string {
  const lines = rows.map((row) =>
    row.map((cell) => escapeCsvField(cell.text, ";")).join(";"),
  );
  return [columns.map(exportColumnLabel).join(";"), ...lines].join("\r\n");
}
