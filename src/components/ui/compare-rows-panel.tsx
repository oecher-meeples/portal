"use client";

import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Anzeige eines fehlenden Werts, in beiden Spalten. */
export const NO_VALUE = "—";

export type CompareRow = {
  key: string;
  label: string;
  leftValue: string;
  rightValue: string;
  /** Linken Wert wählen; ohne Handler nur als erledigt markieren. */
  onPickLeft?: () => void;
  onPickRight: () => void;
  /** Weitere Wahlmöglichkeiten neben links/rechts, je ein eigener Button. */
  alternatives?: { label: string; onPick: () => void }[];
  hint?: string;
};

/**
 * Feldweiser Abgleich zweier Datenstände: je Zeile `links ← / → rechts`.
 * Ein Klick wählt den Wert und blendet die Zeile aus. Geteilt vom
 * BGG-Abgleich (#189) und vom Zusammenführen zweier Titel (#892).
 */
export function CompareRowsPanel({
  heading,
  rows,
  leftActionLabel,
  rightActionLabel,
  emptyText,
  fillEmptyLabel,
  onRowResolved,
  onDone,
}: {
  heading: ReactNode;
  rows: CompareRow[];
  /** Für Screenreader, z. B. „bisherigen Wert behalten“. */
  leftActionLabel: string;
  rightActionLabel: string;
  emptyText: string;
  /** Zeigt einen Button, der alle links leeren Zeilen rechts übernimmt (#887). */
  fillEmptyLabel?: string;
  onRowResolved?: (key: string) => void;
  onDone?: () => void;
}) {
  const [resolved, setResolved] = useState<Set<string>>(new Set());
  const open = rows.filter((row) => !resolved.has(row.key));

  function pick(row: CompareRow, choose?: () => void) {
    choose?.();
    setResolved((prev) => new Set(prev).add(row.key));
    onRowResolved?.(row.key);
  }

  const fillable = open.filter(
    (row) => row.leftValue === NO_VALUE && row.rightValue !== NO_VALUE,
  );

  return (
    <div className="bg-muted/30 flex flex-col gap-3 rounded-md border p-3">
      {fillEmptyLabel && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            for (const row of fillable) pick(row, row.onPickRight);
          }}
          disabled={fillable.length === 0}
          className="self-start"
        >
          {fillEmptyLabel}
        </Button>
      )}
      <p className="text-sm font-medium">{heading}</p>

      {open.length === 0 ? (
        <p className="text-muted-foreground text-sm">{emptyText}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {open.map((row) => (
            <li key={row.key} className="flex flex-col gap-1 text-sm">
              <p className="text-muted-foreground text-xs">{row.label}</p>
              <div className="flex items-stretch gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`${row.label}: ${leftActionLabel}`}
                  onClick={() => pick(row, row.onPickLeft)}
                  className="h-auto flex-1 justify-start gap-1.5 py-1.5 text-left break-words whitespace-normal"
                >
                  <ArrowLeft className="size-4 shrink-0" />
                  {row.leftValue}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`${row.label}: ${rightActionLabel}`}
                  onClick={() => pick(row, row.onPickRight)}
                  className="h-auto flex-1 justify-end gap-1.5 py-1.5 text-right break-words whitespace-normal"
                >
                  {row.rightValue}
                  <ArrowRight className="size-4 shrink-0" />
                </Button>
              </div>
              {row.alternatives?.map((alternative) => (
                <Button
                  key={alternative.label}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => pick(row, alternative.onPick)}
                  className="h-auto py-1.5 break-words whitespace-normal"
                >
                  {alternative.label}
                </Button>
              ))}
              {row.hint && (
                <p className="text-muted-foreground text-xs">{row.hint}</p>
              )}
            </li>
          ))}
        </ul>
      )}

      {onDone && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onDone}
          className="self-end"
        >
          Fertig
        </Button>
      )}
    </div>
  );
}
