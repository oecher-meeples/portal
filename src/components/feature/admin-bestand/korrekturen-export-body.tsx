"use client";

import {
  ExportColumnsPanel,
  type ExportColumnSection,
} from "@/components/feature/admin-bestand/export-columns-panel";
import { ExportPreviewSection } from "@/components/feature/admin-bestand/export-dialog";
import type { ExportLocationOptions } from "@/components/feature/admin-bestand/export-filter-controls";
import {
  ExportPreviewTable,
  useExportPreview,
} from "@/components/feature/admin-bestand/export-preview";
import {
  KorrekturenExportCriteria,
  KorrekturenExportFilters,
} from "@/components/feature/admin-bestand/korrekturen-export-filters-panel";
import { cycleSort, moveColumn } from "@/lib/ludothek/export-edit";
import { previewKorrekturenExport } from "@/lib/ludothek/korrekturen-export";
import {
  DEFAULT_KORREKTUREN_COLUMNS,
  KORREKTUREN_COLUMNS,
  type KorrekturenColumnKey,
  type KorrekturenExportConfig,
} from "@/lib/ludothek/korrekturen-export-config";

const SECTIONS: ExportColumnSection<KorrekturenColumnKey>[] = [
  { id: "columns", columns: KORREKTUREN_COLUMNS },
];

const load = (config: KorrekturenExportConfig) =>
  previewKorrekturenExport(config);
/* Immer laden: die Zähler an den Lücken gelten auch ohne Auswahl. */
const always = () => true;

/** Inhalt des erweiterten Korrekturen-Exports (#1025): Lücken, Spalten,
 * Filter und Vorschau. */
export function KorrekturenExportBody({
  config,
  locationOptions,
  onChange,
}: {
  config: KorrekturenExportConfig;
  locationOptions: ExportLocationOptions | null;
  onChange: (config: KorrekturenExportConfig) => void;
}) {
  const state = useExportPreview(config, load, always);
  const { preview } = state;

  return (
    <>
      <KorrekturenExportCriteria
        config={config}
        counts={preview?.counts ?? null}
        onChange={onChange}
      />
      <div className="grid gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <ExportColumnsPanel
          config={config}
          sections={SECTIONS}
          defaultColumns={DEFAULT_KORREKTUREN_COLUMNS}
          onChange={onChange}
        />
        <KorrekturenExportFilters
          config={config}
          locationOptions={locationOptions}
          onChange={onChange}
        />
      </div>
      <ExportPreviewSection>
        {config.criteria.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Wähle mindestens eine Lücke, um zu exportieren.
          </p>
        ) : (
          <ExportPreviewTable
            state={state}
            noColumns={config.columns.length === 0}
            sort={config.sort}
            onSort={(key) =>
              onChange(cycleSort(config, key as KorrekturenColumnKey))
            }
            onReorder={(from, to) =>
              onChange(
                moveColumn(
                  config,
                  from as KorrekturenColumnKey,
                  to as KorrekturenColumnKey,
                ),
              )
            }
            emptyText="Keine Lücken in dieser Auswahl."
            summary={
              preview && (
                <>
                  <strong className="font-semibold">
                    {preview.total}{" "}
                    {preview.total === 1 ? "Exemplar" : "Exemplare"}
                  </strong>{" "}
                  <span className="text-muted-foreground">
                    mit Lücken {preview.total === 1 ? "wird" : "werden"}{" "}
                    exportiert ({preview.titleCount} Titel)
                  </span>
                </>
              )
            }
          />
        )}
      </ExportPreviewSection>
    </>
  );
}
