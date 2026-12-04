"use client";

import { BestandExportDialog } from "@/components/feature/admin-bestand/bestand-export-dialog";
import { runBestandExport } from "@/components/feature/admin-bestand/bestand-export-run";
import { ExportSplitButton } from "@/components/feature/admin-bestand/export-split-button";
import { readStoredBestandExportConfig } from "@/lib/ludothek/bestand-export-config";

/** Bestands-Export (#905): direkt mit der auf diesem Gerät gespeicherten
 * Konfiguration, sonst mit der Standard-Konfiguration. */
export function BestandExportButton() {
  return (
    <ExportSplitButton
      onDirectExport={() => runBestandExport(readStoredBestandExportConfig())}
      renderDialog={(open, onOpenChange) => (
        <BestandExportDialog open={open} onOpenChange={onOpenChange} />
      )}
    />
  );
}
