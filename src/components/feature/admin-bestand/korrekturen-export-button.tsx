"use client";

import { ExportSplitButton } from "@/components/feature/admin-bestand/export-split-button";
import { KorrekturenExportDialog } from "@/components/feature/admin-bestand/korrekturen-export-dialog";
import { runKorrekturenExport } from "@/components/feature/admin-bestand/korrekturen-export-run";
import { readStoredKorrekturenExportConfig } from "@/lib/ludothek/korrekturen-export-config";

/** CSV-Export fehlender Daten auf „Korrekturen“ (#1025): direkt mit der auf
 * diesem Gerät gespeicherten Konfiguration, sonst mit der Standard-
 * Konfiguration. Unabhängig von Suche und Filtern der Seite. */
export function KorrekturenExportButton() {
  return (
    <ExportSplitButton
      onDirectExport={() =>
        runKorrekturenExport(readStoredKorrekturenExportConfig())
      }
      renderDialog={(open, onOpenChange) => (
        <KorrekturenExportDialog open={open} onOpenChange={onOpenChange} />
      )}
    />
  );
}
