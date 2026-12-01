"use client";

import { Button } from "@/components/ui/button";
import {
  EXPORT_COLUMN_GROUP_LABELS,
  EXPORT_COLUMN_GROUP_NOTES,
  EXPORT_COLUMNS,
  type BestandExportConfig,
  type ExportColumnGroup,
} from "@/lib/ludothek/bestand-export-config";
import {
  selectAllColumns,
  selectDefaultColumns,
  selectNoColumns,
  toggleColumn,
} from "@/lib/ludothek/bestand-export-edit";

const GROUPS = Object.keys(EXPORT_COLUMN_GROUP_LABELS) as ExportColumnGroup[];

/** Spaltenwahl des erweiterten Bestands-Exports (#905): jede Spalte einzeln
 * schaltbar, gruppiert. Die Reihenfolge bestimmt die Vorschau-Kopfzeile. */
export function BestandExportColumnsPanel({
  config,
  onChange,
}: {
  config: BestandExportConfig;
  onChange: (config: BestandExportConfig) => void;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-2" aria-label="Spalten">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Spalten
        </h3>
        <div className="flex items-center gap-1 text-xs">
          <span className="text-muted-foreground mr-1">
            {config.columns.length} von {EXPORT_COLUMNS.length} gewählt
          </span>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => onChange(selectDefaultColumns(config))}
          >
            Standard
          </Button>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => onChange(selectAllColumns(config))}
          >
            Alle
          </Button>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => onChange(selectNoColumns(config))}
          >
            Keine
          </Button>
        </div>
      </div>
      <div className="bg-muted/30 flex max-h-80 flex-col gap-4 overflow-y-auto rounded-lg border p-3">
        {GROUPS.map((group) => (
          <fieldset key={group} className="min-w-0">
            <legend className="mb-1 text-xs font-semibold">
              {EXPORT_COLUMN_GROUP_LABELS[group]}
              {EXPORT_COLUMN_GROUP_NOTES[group] && (
                <span className="text-muted-foreground ml-2 font-normal">
                  {EXPORT_COLUMN_GROUP_NOTES[group]}
                </span>
              )}
            </legend>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-4">
              {EXPORT_COLUMNS.filter((column) => column.group === group).map(
                (column) => (
                  <label
                    key={column.key}
                    className="flex items-center gap-2 py-1 text-sm"
                  >
                    <input
                      type="checkbox"
                      className="accent-primary size-4"
                      checked={config.columns.includes(column.key)}
                      onChange={() =>
                        onChange(toggleColumn(config, column.key))
                      }
                    />
                    {column.label}
                  </label>
                ),
              )}
            </div>
          </fieldset>
        ))}
      </div>
    </section>
  );
}
