"use client";

import { Button } from "@/components/ui/button";
import {
  addColumns,
  toggleColumn,
  withColumns,
  type ColumnConfig,
} from "@/lib/ludothek/export-edit";

export type ExportColumnSection<K extends string> = {
  id: string;
  label?: string;
  note?: string;
  columns: readonly { key: K; label: string }[];
};

/** Knöpfe „Standard / Alle / Keine“ über einer Mehrfachauswahl. */
export function ExportSelectionShortcuts({
  summary,
  onDefault,
  onAll,
  onNone,
}: {
  summary: string;
  onDefault: () => void;
  onAll: () => void;
  onNone: () => void;
}) {
  return (
    <div className="flex items-center gap-1 text-xs">
      <span className="text-muted-foreground mr-1">{summary}</span>
      <Button variant="ghost" size="xs" onClick={onDefault}>
        Standard
      </Button>
      <Button variant="ghost" size="xs" onClick={onAll}>
        Alle
      </Button>
      <Button variant="ghost" size="xs" onClick={onNone}>
        Keine
      </Button>
    </div>
  );
}

/** Spaltenwahl eines erweiterten CSV-Exports: jede Spalte einzeln schaltbar.
 * Die Reihenfolge bestimmt die Vorschau-Kopfzeile. */
export function ExportColumnsPanel<
  K extends string,
  C extends ColumnConfig<K>,
>({
  config,
  sections,
  defaultColumns,
  onChange,
}: {
  config: C;
  sections: readonly ExportColumnSection<K>[];
  defaultColumns: readonly K[];
  onChange: (config: C) => void;
}) {
  const allKeys = sections.flatMap((section) =>
    section.columns.map((column) => column.key),
  );

  return (
    <section className="flex min-w-0 flex-col gap-2" aria-label="Spalten">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Spalten
        </h3>
        <ExportSelectionShortcuts
          summary={`${config.columns.length} von ${allKeys.length} gewählt`}
          onDefault={() => onChange(withColumns(config, [...defaultColumns]))}
          onAll={() => onChange(addColumns(config, allKeys))}
          onNone={() => onChange(withColumns(config, []))}
        />
      </div>
      <div className="bg-muted/30 flex max-h-80 flex-col gap-4 overflow-y-auto rounded-lg border p-3">
        {sections.map((section) => (
          <fieldset key={section.id} className="min-w-0">
            {section.label && (
              <legend className="mb-1 text-xs font-semibold">
                {section.label}
                {section.note && (
                  <span className="text-muted-foreground ml-2 font-normal">
                    {section.note}
                  </span>
                )}
              </legend>
            )}
            <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-4">
              {section.columns.map((column) => (
                <label
                  key={column.key}
                  className="flex items-center gap-2 py-1 text-sm"
                >
                  <input
                    type="checkbox"
                    className="accent-primary size-4"
                    checked={config.columns.includes(column.key)}
                    onChange={() => onChange(toggleColumn(config, column.key))}
                  />
                  {column.label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </section>
  );
}
