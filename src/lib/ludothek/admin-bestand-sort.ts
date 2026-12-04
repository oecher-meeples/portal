/** Spaltensortierung der Bestandstabelle (#1029) — reine Logik, kein Prisma. */
import type { AdminBoardGameRow } from "@/lib/ludothek/admin-bestand-rows";
import type { SortDirection } from "@/lib/ludothek/browser-sort";
import { ZUSTAND_LABELS } from "@/lib/ludothek/zustand-labels";

export type AdminBestandSortKey =
  | "title"
  | "inventoryNumber"
  | "value"
  | "location"
  | "zustand"
  | "lastChecked";

export type AdminBestandSort = { key: AdminBestandSortKey; dir: SortDirection };

type SortableRow = Pick<
  AdminBoardGameRow,
  | "title"
  | "inventoryNumber"
  | "valueCents"
  | "responsibleName"
  | "unitChain"
  | "zustand"
  | "lastCheckedAtMs"
>;

const SORT_VALUES: Record<
  AdminBestandSortKey,
  (row: SortableRow) => string | number | null
> = {
  title: (row) => row.title,
  inventoryNumber: (row) => row.inventoryNumber,
  value: (row) => row.valueCents,
  // Wie in der Zelle gelesen: erst die Person, dann die Lagerort-Kette.
  location: (row) =>
    [row.responsibleName, row.unitChain].filter(Boolean).join(" ") || null,
  zustand: (row) => ZUSTAND_LABELS[row.zustand],
  lastChecked: (row) => row.lastCheckedAtMs,
};

/** Klickfolge je Spalte: aufsteigend → absteigend → Standardreihenfolge. */
export function nextAdminBestandSort(
  current: AdminBestandSort | null,
  key: AdminBestandSortKey,
): AdminBestandSort | null {
  if (current?.key !== key) return { key, dir: "asc" };
  return current.dir === "asc" ? { key, dir: "desc" } : null;
}

const collator = new Intl.Collator("de", {
  sensitivity: "base",
  numeric: true,
});

/**
 * Ohne Sortierung bleibt die Eingangsreihenfolge (Titel). Fehlende Angaben
 * stehen in beiden Richtungen am Ende, Gleichstand behält die
 * Eingangsreihenfolge.
 */
export function sortAdminBestandRows<R extends SortableRow>(
  rows: R[],
  sort: AdminBestandSort | null,
): R[] {
  if (!sort) return rows;
  const value = SORT_VALUES[sort.key];
  const sign = sort.dir === "asc" ? 1 : -1;
  return [...rows].sort((rowA, rowB) => {
    const a = value(rowA);
    const b = value(rowB);
    if (a === null || b === null) {
      return Number(a === null) - Number(b === null);
    }
    return (
      sign *
      (typeof a === "number" && typeof b === "number"
        ? a - b
        : collator.compare(String(a), String(b)))
    );
  });
}
