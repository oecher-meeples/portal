"use client";

import { useState } from "react";
import {
  DEFAULT_CORRECTION_FILTER,
  filterCorrectionRows,
  type CorrectionFilter,
} from "@/lib/ludothek/title-correction-filters";
import type { CorrectionRow } from "@/lib/ludothek/title-corrections";

/**
 * Filter und Bearbeitungsmodus der Seite „Korrekturen“ (#1010/#1011). Solange
 * bearbeitet wird, bleibt die Trefferliste stehen — auch wenn ein Titel den
 * Filter nicht mehr erfüllt; erst eine Filteränderung sucht neu.
 */
export function useTitleCorrectionEditing(rows: CorrectionRow[]) {
  const [filter, setFilter] = useState(DEFAULT_CORRECTION_FILTER);
  /** `null`: nicht im Bearbeiten-Modus. */
  const [frozenIds, setFrozenIds] = useState<string[] | null>(null);

  const matchingIds = (next: CorrectionFilter) =>
    filterCorrectionRows(rows, next).map((row) => row.id);
  const editAll = frozenIds !== null;
  const byId = new Map(rows.map((row) => [row.id, row]));
  const visible = frozenIds
    ? frozenIds.flatMap((id) => byId.get(id) ?? [])
    : filterCorrectionRows(rows, filter);

  return {
    filter,
    visible,
    editAll,
    changeFilter(patch: Partial<CorrectionFilter>) {
      const next = { ...filter, ...patch };
      setFilter(next);
      if (editAll) setFrozenIds(matchingIds(next));
    },
    toggleAll: () => setFrozenIds(editAll ? null : matchingIds(filter)),
  };
}

export type TitleCorrectionEditing = ReturnType<
  typeof useTitleCorrectionEditing
>;
