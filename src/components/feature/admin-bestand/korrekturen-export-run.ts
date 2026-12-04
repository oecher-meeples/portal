import { exportKorrekturenCsv } from "@/lib/ludothek/korrekturen-export";
import type { KorrekturenExportConfig } from "@/lib/ludothek/korrekturen-export-config";
import { downloadCsv } from "@/lib/utils/csv";

/** Erzeugt die CSV der fehlenden Daten und lädt sie herunter (#1025) — der
 * eine Weg für den Direktexport und den erweiterten Dialog. */
export async function runKorrekturenExport(config: KorrekturenExportConfig) {
  const result = await exportKorrekturenCsv(config);
  if ("error" in result) return result;

  downloadCsv(result.filename, result.csv);
  return { success: true as const };
}
