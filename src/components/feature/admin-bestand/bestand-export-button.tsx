"use client";

import { ActionButton } from "@/components/ui/action-button";
import { exportBestandCsv } from "@/lib/ludothek/bestand-csv";
import { readStoredBestandExportConfig } from "@/lib/ludothek/bestand-export-config";
import { downloadCsv } from "@/lib/utils/csv";

/**
 * Exportiert sofort, ohne Dialog (#905): mit der auf diesem Gerät gespeicherten
 * Konfiguration, sonst mit der Standard-Konfiguration.
 */
export function BestandExportButton() {
  async function handleExport() {
    const result = await exportBestandCsv(readStoredBestandExportConfig());
    if ("error" in result) return result;

    downloadCsv(result.filename, result.csv);
    return { success: true as const };
  }

  return (
    <ActionButton
      action={handleExport}
      variant="outline"
      pendingLabel="Erzeuge CSV …"
    >
      CSV-Export
    </ActionButton>
  );
}
