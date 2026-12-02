import {
  EXPORT_COLUMN_BY_KEY,
  type ExportColumnKey,
  type ExportSort,
} from "@/lib/ludothek/bestand-export-config";

/** Eine Zelle des Exports: `raw` zum Sortieren (Datum als Zeitstempel,
 * Betrag in Cent), `text` für die CSV. `raw: null` = leer. */
export type ExportCell = { raw: string | number | null; text: string };

export const EMPTY_CELL: ExportCell = { raw: null, text: "" };

function compareRaw(
  a: string | number,
  b: string | number,
  type: "text" | "number" | "date",
): number {
  if (type !== "text") return Number(a) - Number(b);
  return String(a).localeCompare(String(b), "de", { numeric: true });
}

/**
 * Sortiert Zeilen nach den gewählten Spalten, die erste Sortierung ist die
 * wichtigste. Leere Werte stehen immer hinten, egal in welcher Richtung.
 * Stabil: gleiche Werte behalten ihre bisherige Reihenfolge.
 */
export function sortExportRows(
  rows: ExportCell[][],
  columns: ExportColumnKey[],
  sort: ExportSort[],
): ExportCell[][] {
  const keys = sort.flatMap((entry) => {
    const index = columns.indexOf(entry.key);
    const type = EXPORT_COLUMN_BY_KEY.get(entry.key)?.type;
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
