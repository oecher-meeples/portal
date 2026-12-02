"use client";

import { useEffect, useState } from "react";
import { ReorderSortTable } from "@/components/ui/reorder-sort-table";
import { useDebouncedValue } from "@/components/ui/use-debounced-value";
import { previewBestandExport } from "@/lib/ludothek/bestand-csv";
import type { BestandExportConfig } from "@/lib/ludothek/bestand-export-config";

type Preview = Extract<
  Awaited<ReturnType<typeof previewBestandExport>>,
  { success: true }
>;

const DEBOUNCE_MS = 300;

/** Vorschau des erweiterten Bestands-Exports (#905): die ersten Zeilen und
 * die Gesamtzahl, aus derselben Tabelle wie die CSV. Kopfzeile ziehen ordnet
 * die Spalten, ein Klick sortiert. */
export function BestandExportPreview({
  config,
  onSort,
  onReorder,
}: {
  config: BestandExportConfig;
  onSort: (key: string) => void;
  onReorder: (fromKey: string, toKey: string) => void;
}) {
  const serialized = JSON.stringify(config);
  const settled = useDebouncedValue(serialized, DEBOUNCE_MS);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const noColumns = config.columns.length === 0;

  useEffect(() => {
    if ((JSON.parse(settled) as BestandExportConfig).columns.length === 0) {
      return;
    }
    let cancelled = false;
    void previewBestandExport(JSON.parse(settled)).then((result) => {
      if (cancelled) return;
      if (!result.success) {
        setError(result.error ?? "Unbekannter Fehler.");
        return;
      }
      setError(null);
      setPreview(result);
    });
    return () => {
      cancelled = true;
    };
  }, [settled]);

  if (noColumns) {
    return (
      <p className="text-muted-foreground text-sm">
        Wähle mindestens eine Spalte, um die Vorschau zu sehen.
      </p>
    );
  }
  if (error) return <p className="text-destructive text-sm">{error}</p>;
  if (!preview) {
    return <p className="text-muted-foreground text-sm">Lade Vorschau …</p>;
  }

  const updating = settled !== serialized;

  return (
    <div className="flex flex-col gap-2" aria-busy={updating}>
      <div className={updating ? "opacity-60 transition-opacity" : undefined}>
        <ReorderSortTable
          columns={preview.columns.map((column) => ({
            key: column.key,
            label: column.label,
            numeric: column.type !== "text",
          }))}
          rows={preview.rows}
          sort={config.sort}
          onSort={onSort}
          onReorder={onReorder}
          emptyText="Mit diesen Filtern wird nichts exportiert."
        />
      </div>
      <p className="text-sm" aria-live="polite">
        <strong className="font-semibold">
          {preview.total} {preview.total === 1 ? "Datensatz" : "Datensätze"}
        </strong>{" "}
        <span className="text-muted-foreground">
          werden exportiert
          {preview.rows.length > 0 &&
            ` · die Vorschau zeigt die ersten ${preview.rows.length}`}
        </span>
      </p>
    </div>
  );
}
