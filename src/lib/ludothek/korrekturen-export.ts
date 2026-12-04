"use server";

import { findActionActor } from "@/lib/auth/action-guards";
import { buildExportCsv } from "@/lib/ludothek/export-table";
import {
  KORREKTUREN_COLUMN_BY_KEY,
  normalizeKorrekturenExportConfig,
  type KorrekturenColumnKey,
} from "@/lib/ludothek/korrekturen-export-config";
import { loadKorrekturenExportTable } from "@/lib/ludothek/korrekturen-export-rows";

const PREVIEW_ROWS = 5;
const NO_PERMISSION = "Keine Berechtigung für den Korrekturen-Export.";

/** Die Konfiguration kommt vom Client und wird immer neu normalisiert.
 * `null` ohne `games:manage`. */
async function authorizedConfig(input: unknown) {
  const actor = (await findActionActor("games:manage"))?.user;
  return actor ? normalizeKorrekturenExportConfig(input) : null;
}

function columnInfo(key: KorrekturenColumnKey) {
  const { label, type } = KORREKTUREN_COLUMN_BY_KEY.get(key)!;
  return { key, label, type };
}

/** Die CSV der Exemplare mit Lücken (#1025). */
export async function exportKorrekturenCsv(input: unknown) {
  const config = await authorizedConfig(input);
  if (!config) return { error: NO_PERMISSION };
  if (config.criteria.length === 0) {
    return { error: "Wähle mindestens eine Lücke." };
  }
  if (config.columns.length === 0) {
    return { error: "Wähle mindestens eine Spalte." };
  }
  const table = await loadKorrekturenExportTable(config);
  return {
    success: true as const,
    filename: `korrekturen-export-${new Date().toISOString().slice(0, 10)}.csv`,
    csv: buildExportCsv(
      table.columns.map((key) => columnInfo(key).label),
      table.rows,
    ),
    count: table.rows.length,
  };
}

/** Die ersten Zeilen und die Zahlen dessen, was `exportKorrekturenCsv`
 * schreibt. Auch ohne Lücken- oder Spaltenwahl aufrufbar, wegen der Zähler. */
export async function previewKorrekturenExport(input: unknown) {
  const config = await authorizedConfig(input);
  if (!config) return { error: NO_PERMISSION };
  const table = await loadKorrekturenExportTable(config);
  return {
    success: true as const,
    columns: table.columns.map(columnInfo),
    rows: table.rows
      .slice(0, PREVIEW_ROWS)
      .map((row) => row.map((cell) => cell.text)),
    total: table.rows.length,
    titleCount: table.titleCount,
    counts: table.counts,
  };
}
