import { exportBestandCsv } from "@/lib/ludothek/bestand-csv";
import type { BestandExportConfig } from "@/lib/ludothek/bestand-export-config";
import { downloadCsv } from "@/lib/utils/csv";

/** Erzeugt die CSV zur Konfiguration und lädt sie herunter (#905) — der eine
 * Weg für den Direktexport und den erweiterten Dialog. */
export async function runBestandExport(config: BestandExportConfig) {
  const result = await exportBestandCsv(config);
  if ("error" in result) return result;

  downloadCsv(result.filename, result.csv);
  return { success: true as const };
}
