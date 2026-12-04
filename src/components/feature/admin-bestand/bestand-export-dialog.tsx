"use client";

import { BestandExportColumnsPanel } from "@/components/feature/admin-bestand/bestand-export-columns-panel";
import { BestandExportFiltersPanel } from "@/components/feature/admin-bestand/bestand-export-filters-panel";
import { BestandExportPreview } from "@/components/feature/admin-bestand/bestand-export-preview";
import { runBestandExport } from "@/components/feature/admin-bestand/bestand-export-run";
import {
  ExportDialog,
  ExportPreviewSection,
  useExportDialog,
} from "@/components/feature/admin-bestand/export-dialog";
import {
  defaultBestandExportConfig,
  readStoredBestandExportConfig,
  storeBestandExportConfig,
  type ExportColumnKey,
} from "@/lib/ludothek/bestand-export-config";
import { cycleSort, moveColumn } from "@/lib/ludothek/export-edit";

const SOURCE = {
  defaults: defaultBestandExportConfig,
  read: readStoredBestandExportConfig,
  store: storeBestandExportConfig,
  run: runBestandExport,
};

/** „Erweiterter Export“ (#905): Spalten, Filter und Vorschau. Unabhängig von
 * den Filtern der Bestandsliste. */
export function BestandExportDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const state = useExportDialog(SOURCE);
  const { config, setConfig } = state;

  return (
    <ExportDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Bestand als CSV exportieren"
      description="Wähle, welche Werte pro physischem Exemplar in die Datei kommen und welche Exemplare dazugehören. Die Vorschau zeigt, was herauskommt."
      canSubmit={config.columns.length > 0}
      state={state}
    >
      <div className="grid gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <BestandExportColumnsPanel config={config} onChange={setConfig} />
        <BestandExportFiltersPanel
          filters={config.filters}
          locationOptions={state.locationOptions}
          onChange={(filters) => setConfig({ ...config, filters })}
        />
      </div>
      <ExportPreviewSection>
        <BestandExportPreview
          config={config}
          onSort={(key) => setConfig(cycleSort(config, key as ExportColumnKey))}
          onReorder={(from, to) =>
            setConfig(
              moveColumn(
                config,
                from as ExportColumnKey,
                to as ExportColumnKey,
              ),
            )
          }
        />
      </ExportPreviewSection>
    </ExportDialog>
  );
}
