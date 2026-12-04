"use client";

import {
  ExportDialog,
  useExportDialog,
} from "@/components/feature/admin-bestand/export-dialog";
import { KorrekturenExportBody } from "@/components/feature/admin-bestand/korrekturen-export-body";
import { runKorrekturenExport } from "@/components/feature/admin-bestand/korrekturen-export-run";
import {
  defaultKorrekturenExportConfig,
  readStoredKorrekturenExportConfig,
  storeKorrekturenExportConfig,
} from "@/lib/ludothek/korrekturen-export-config";

const SOURCE = {
  defaults: defaultKorrekturenExportConfig,
  read: readStoredKorrekturenExportConfig,
  store: storeKorrekturenExportConfig,
  run: runKorrekturenExport,
};

/** „Erweiterter Export“ der fehlenden Daten (#1025). */
export function KorrekturenExportDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const state = useExportDialog(SOURCE);
  const { config } = state;

  return (
    <ExportDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Fehlende Daten als CSV exportieren"
      description="Eine Zeile je Vereinsexemplar, dem mindestens eine der gewählten Angaben fehlt. Private Exemplare und Titel ohne Exemplar sind nicht dabei."
      canSubmit={config.columns.length > 0 && config.criteria.length > 0}
      state={state}
    >
      {/* Eigene Komponente: die Vorschau lädt erst bei offenem Dialog. */}
      <KorrekturenExportBody
        config={config}
        locationOptions={state.locationOptions}
        onChange={state.setConfig}
      />
    </ExportDialog>
  );
}
