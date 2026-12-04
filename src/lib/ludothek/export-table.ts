/* Tabelle eines CSV-Exports, unabhängig vom Spaltenkatalog — geteilt von
 * Bestands-Export (#905) und Korrekturen-Export (#1025). Clientsicher. */
import { escapeCsvField } from "@/lib/utils/csv";

export type ExportColumnType = "text" | "number" | "date";

/** Eine Zelle: `raw` zum Sortieren (Datum als Zeitstempel, Betrag in Cent),
 * `text` für die CSV. `raw: null` = leer. */
export type ExportCell = { raw: string | number | null; text: string };

export const EMPTY_CELL: ExportCell = { raw: null, text: "" };

export type ExportSortEntry<K extends string> = { key: K; dir: "asc" | "desc" };

function compareRaw(
  a: string | number,
  b: string | number,
  type: ExportColumnType,
): number {
  if (type !== "text") return Number(a) - Number(b);
  return String(a).localeCompare(String(b), "de", { numeric: true });
}

/**
 * Sortiert Zeilen nach den gewählten Spalten, die erste Sortierung ist die
 * wichtigste. Leere Werte stehen immer hinten, egal in welcher Richtung.
 * Stabil: gleiche Werte behalten ihre bisherige Reihenfolge.
 */
export function sortCellRows<K extends string>(
  rows: ExportCell[][],
  columns: readonly K[],
  sort: readonly ExportSortEntry<K>[],
  typeOf: (key: K) => ExportColumnType | undefined,
): ExportCell[][] {
  const keys = sort.flatMap((entry) => {
    const index = columns.indexOf(entry.key);
    const type = typeOf(entry.key);
    return index < 0 || !type ? [] : [{ index, type, dir: entry.dir }];
  });
  if (keys.length === 0) return rows;

  return rows
    .map((row, position) => ({ row, position }))
    .sort((a, b) => {
      for (const { index, type, dir } of keys) {
        const left = a.row[index]!.raw;
        const right = b.row[index]!.raw;
        if (left === null || right === null) {
          if (left === right) continue;
          return left === null ? 1 : -1;
        }
        const result = compareRaw(left, right, type);
        if (result !== 0) return dir === "asc" ? result : -result;
      }
      return a.position - b.position;
    })
    .map(({ row }) => row);
}

/** Semikolon-getrennt, eine Kopfzeile. */
export function buildExportCsv(
  headers: string[],
  rows: ExportCell[][],
): string {
  const lines = rows.map((row) =>
    row.map((cell) => escapeCsvField(cell.text, ";")).join(";"),
  );
  return [headers.join(";"), ...lines].join("\r\n");
}
