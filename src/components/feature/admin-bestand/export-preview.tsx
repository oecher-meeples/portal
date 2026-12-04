"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  ReorderSortTable,
  type ReorderSortState,
} from "@/components/ui/reorder-sort-table";
import { useDebouncedValue } from "@/components/ui/use-debounced-value";
import type { ExportColumnType } from "@/lib/ludothek/export-table";

export type ExportPreviewData = {
  success: true;
  columns: { key: string; label: string; type: ExportColumnType }[];
  rows: string[][];
  total: number;
};

const DEBOUNCE_MS = 300;

/**
 * Lädt die Vorschau zur Konfiguration, kurz verzögert. `load` und `canLoad`
 * müssen stabile Funktionen sein (auf Modulebene).
 */
export function useExportPreview<
  C,
  R extends ExportPreviewData | { success?: undefined; error?: string },
>(config: C, load: (config: C) => Promise<R>, canLoad: (config: C) => boolean) {
  type Preview = Extract<R, { success: true }>;
  const serialized = JSON.stringify(config);
  const settled = useDebouncedValue(serialized, DEBOUNCE_MS);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const next = JSON.parse(settled) as C;
    if (!canLoad(next)) return;
    let cancelled = false;
    void load(next).then((result) => {
      if (cancelled) return;
      if (!result.success) {
        setError(result.error ?? "Unbekannter Fehler.");
        return;
      }
      setError(null);
      setPreview(result as Preview);
    });
    return () => {
      cancelled = true;
    };
  }, [settled, load, canLoad]);

  return { preview, error, updating: settled !== serialized };
}

/** Die ersten Zeilen eines Exports; Kopfzeile ziehen ordnet die Spalten, ein
 * Klick sortiert. */
export function ExportPreviewTable({
  state,
  noColumns,
  sort,
  onSort,
  onReorder,
  emptyText,
  summary,
}: {
  state: {
    preview: ExportPreviewData | null;
    error: string | null;
    updating: boolean;
  };
  noColumns: boolean;
  sort: ReorderSortState[];
  onSort: (key: string) => void;
  onReorder: (fromKey: string, toKey: string) => void;
  emptyText: string;
  /** Satz unter der Tabelle, z. B. die Zahl der Datensätze. */
  summary: ReactNode;
}) {
  const { preview, error, updating } = state;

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
          sort={sort}
          onSort={onSort}
          onReorder={onReorder}
          emptyText={emptyText}
        />
      </div>
      <p className="text-sm" aria-live="polite">
        {summary}
      </p>
    </div>
  );
}
