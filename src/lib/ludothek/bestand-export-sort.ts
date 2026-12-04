import {
  EXPORT_COLUMN_BY_KEY,
  type ExportColumnKey,
  type ExportSort,
} from "@/lib/ludothek/bestand-export-config";
import { sortCellRows, type ExportCell } from "@/lib/ludothek/export-table";

export { EMPTY_CELL, type ExportCell } from "@/lib/ludothek/export-table";

/** Sortierung des Bestands-Exports (#905), siehe `sortCellRows`. */
export function sortExportRows(
  rows: ExportCell[][],
  columns: ExportColumnKey[],
  sort: ExportSort[],
): ExportCell[][] {
  return sortCellRows(
    rows,
    columns,
    sort,
    (key) => EXPORT_COLUMN_BY_KEY.get(key)?.type,
  );
}
