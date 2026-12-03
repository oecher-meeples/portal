"use client";

import { useState } from "react";
import {
  DEFAULT_CORRECTION_FILTER,
  filterCorrectionRows,
  type CorrectionFilter,
} from "@/lib/ludothek/title-correction-filters";
import type { CorrectionRow } from "@/lib/ludothek/title-corrections";

function toggled(set: ReadonlySet<string>, id: string) {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
}

type EditState = {
  all: boolean;
  rows: ReadonlySet<string>;
  copies: ReadonlySet<string>;
};

const NOT_EDITING: EditState = {
  all: false,
  rows: new Set(),
  copies: new Set(),
};

function isActive(edit: EditState, rows: readonly CorrectionRow[]) {
  return (
    edit.all ||
    rows.some(
      (row) =>
        edit.rows.has(row.id) ||
        row.copies.some((copy) => edit.copies.has(copy.id)),
    )
  );
}

/**
 * Filter und Bearbeitungsmodus der Seite „Korrekturen“ (#1010/#1011). Solange
 * etwas bearbeitet wird, bleibt die Trefferliste stehen — auch wenn ein Titel
 * den Filter nicht mehr erfüllt; erst eine Filteränderung sucht neu.
 */
export function useTitleCorrectionEditing(rows: CorrectionRow[]) {
  const [filter, setFilter] = useState(DEFAULT_CORRECTION_FILTER);
  const [edit, setEdit] = useState(NOT_EDITING);
  const [frozenIds, setFrozenIds] = useState<string[] | null>(null);

  const matchingIds = (next: CorrectionFilter) =>
    filterCorrectionRows(rows, next).map((row) => row.id);
  const editing = isActive(edit, rows);
  const byId = new Map(rows.map((row) => [row.id, row]));
  const visible =
    editing && frozenIds
      ? frozenIds.flatMap((id) => byId.get(id) ?? [])
      : filterCorrectionRows(rows, filter);

  function applyEdit(next: EditState) {
    setFrozenIds(editing ? frozenIds : matchingIds(filter));
    setEdit(next);
  }

  return {
    filter,
    visible,
    editAll: edit.all,
    changeFilter(patch: Partial<CorrectionFilter>) {
      const next = { ...filter, ...patch };
      setFilter(next);
      if (editing) setFrozenIds(matchingIds(next));
    },
    isEditingRow: (id: string) => edit.all || edit.rows.has(id),
    isEditingCopy: (rowId: string, copyId: string) =>
      edit.all || edit.rows.has(rowId) || edit.copies.has(copyId),
    isCopyToggled: (copyId: string) => edit.copies.has(copyId),
    /** „Fertig“ beendet auch einzeln geöffnete Titel und Exemplare. */
    toggleAll: () => applyEdit(edit.all ? NOT_EDITING : { ...edit, all: true }),
    toggleRow: (id: string) =>
      applyEdit({ ...edit, rows: toggled(edit.rows, id) }),
    toggleCopy: (id: string) =>
      applyEdit({ ...edit, copies: toggled(edit.copies, id) }),
  };
}

export type TitleCorrectionEditing = ReturnType<
  typeof useTitleCorrectionEditing
>;
