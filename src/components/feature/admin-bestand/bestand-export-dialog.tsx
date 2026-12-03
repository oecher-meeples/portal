"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { BestandExportColumnsPanel } from "@/components/feature/admin-bestand/bestand-export-columns-panel";
import {
  BestandExportFiltersPanel,
  type ExportLocationOptions,
} from "@/components/feature/admin-bestand/bestand-export-filters-panel";
import { BestandExportPreview } from "@/components/feature/admin-bestand/bestand-export-preview";
import { runBestandExport } from "@/components/feature/admin-bestand/bestand-export-run";
import { listBestandExportLocationOptions } from "@/lib/ludothek/bestand-csv";
import {
  defaultBestandExportConfig,
  readStoredBestandExportConfig,
  storeBestandExportConfig,
  type ExportColumnKey,
} from "@/lib/ludothek/bestand-export-config";
import { cycleSort, moveColumn } from "@/lib/ludothek/bestand-export-edit";

/**
 * „Erweiterter Export“ (#905): Spalten, Filter und Vorschau. Startet mit der
 * auf diesem Gerät gespeicherten bzw. der Standard-Konfiguration und speichert
 * nur, wenn beim Export der Haken gesetzt ist. Unabhängig von den Filtern der
 * Bestandsliste.
 */
export function BestandExportDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [config, setConfig] = useState(defaultBestandExportConfig);
  const [remember, setRemember] = useState(false);
  const [locationOptions, setLocationOptions] =
    useState<ExportLocationOptions | null>(null);

  async function handleOpen() {
    setConfig(readStoredBestandExportConfig());
    setRemember(false);
    const result = await listBestandExportLocationOptions();
    if (result.success) setLocationOptions(result);
  }

  async function handleExport() {
    if (remember) storeBestandExportConfig(config);
    return runBestandExport(config);
  }

  return (
    <ActionDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Bestand als CSV exportieren"
      description="Wähle, welche Werte pro physischem Exemplar in die Datei kommen und welche Exemplare dazugehören. Die Vorschau zeigt, was herauskommt."
      submitLabel="Jetzt exportieren"
      pendingLabel="Erzeuge CSV …"
      canSubmit={config.columns.length > 0}
      contentClassName="max-h-[92vh] overflow-y-auto sm:max-w-5xl"
      action={handleExport}
      onOpen={handleOpen}
    >
      <div className="grid gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <BestandExportColumnsPanel config={config} onChange={setConfig} />
        <BestandExportFiltersPanel
          filters={config.filters}
          locationOptions={locationOptions}
          onChange={(filters) => setConfig({ ...config, filters })}
        />
      </div>
      <section className="flex min-w-0 flex-col gap-2" aria-label="Vorschau">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
            Vorschau
          </h3>
          <p className="text-muted-foreground text-xs">
            Spaltenköpfe ziehen ändert die Reihenfolge in der Datei. Klick
            sortiert: aufsteigend, absteigend, aus.
          </p>
        </div>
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
      </section>
      <div className="flex flex-col gap-1 border-t pt-3">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="accent-primary size-4"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          />
          Konfiguration auf dem Gerät speichern?
        </label>
        <p className="text-muted-foreground text-xs">
          Gespeichert wird nur in diesem Browser; beim Abmelden ist die
          Konfiguration wieder weg.
        </p>
      </div>
    </ActionDialog>
  );
}
