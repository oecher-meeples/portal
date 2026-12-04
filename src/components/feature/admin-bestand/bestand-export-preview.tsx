"use client";

import {
  ExportPreviewTable,
  useExportPreview,
} from "@/components/feature/admin-bestand/export-preview";
import { previewBestandExport } from "@/lib/ludothek/bestand-csv";
import type { BestandExportConfig } from "@/lib/ludothek/bestand-export-config";

const load = (config: BestandExportConfig) => previewBestandExport(config);
const hasColumns = (config: BestandExportConfig) => config.columns.length > 0;

/** Vorschau des erweiterten Bestands-Exports (#905): die ersten Zeilen und
 * die Gesamtzahl, aus derselben Tabelle wie die CSV. */
export function BestandExportPreview({
  config,
  onSort,
  onReorder,
}: {
  config: BestandExportConfig;
  onSort: (key: string) => void;
  onReorder: (fromKey: string, toKey: string) => void;
}) {
  const state = useExportPreview(config, load, hasColumns);
  const { preview } = state;

  return (
    <ExportPreviewTable
      state={state}
      noColumns={!hasColumns(config)}
      sort={config.sort}
      onSort={onSort}
      onReorder={onReorder}
      emptyText="Mit diesen Filtern wird nichts exportiert."
      summary={
        preview && (
          <>
            <strong className="font-semibold">
              {preview.total} {preview.total === 1 ? "Datensatz" : "Datensätze"}
            </strong>{" "}
            <span className="text-muted-foreground">
              werden exportiert
              {preview.rows.length > 0 &&
                ` · die Vorschau zeigt die ersten ${preview.rows.length}`}
            </span>
          </>
        )
      }
    />
  );
}
