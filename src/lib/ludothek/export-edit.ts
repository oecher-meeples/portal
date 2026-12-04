import type { ExportSortEntry } from "@/lib/ludothek/export-table";

/**
 * Reine Änderungen an einer Export-Konfiguration (#905, #1025) — was der
 * Dialog bei Klick, Haken und Ziehen mit ihr macht, damit es testbar ist und
 * die Komponenten schlank bleiben.
 */
export type ColumnConfig<K extends string> = {
  columns: K[];
  sort: ExportSortEntry<K>[];
};

/** Neue Spaltenwahl; Sortierungen auf abgewählte Spalten fallen weg. */
export function withColumns<C extends ColumnConfig<string>>(
  config: C,
  columns: C["columns"],
): C {
  return {
    ...config,
    columns,
    sort: config.sort.filter((entry) => columns.includes(entry.key)),
  };
}

/** Fehlende Spalten ans Ende hängen, die Reihenfolge der übrigen bleibt. */
export function addColumns<C extends ColumnConfig<string>>(
  config: C,
  keys: readonly C["columns"][number][],
): C {
  const missing = keys.filter((key) => !config.columns.includes(key));
  return withColumns(config, [...config.columns, ...missing]);
}

/** Haken an einer Spalte: neue Spalten kommen ans Ende. */
export function toggleColumn<C extends ColumnConfig<string>>(
  config: C,
  key: C["columns"][number],
): C {
  return config.columns.includes(key)
    ? withColumns(
        config,
        config.columns.filter((column) => column !== key),
      )
    : addColumns(config, [key]);
}

/** Spalte `from` an die Stelle von Spalte `to` ziehen. */
export function moveColumn<C extends ColumnConfig<string>>(
  config: C,
  from: C["columns"][number],
  to: C["columns"][number],
): C {
  const fromIndex = config.columns.indexOf(from);
  const toIndex = config.columns.indexOf(to);
  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return config;
  const columns = [...config.columns];
  columns.splice(fromIndex, 1);
  columns.splice(toIndex, 0, from);
  return { ...config, columns };
}

/** Klick auf eine Kopfzelle: aufsteigend, absteigend, aus. Neue Sortierungen
 * kommen hinten an, die Klickreihenfolge ist die Priorität. */
export function cycleSort<C extends ColumnConfig<string>>(
  config: C,
  key: C["columns"][number],
): C {
  const current = config.sort.find((entry) => entry.key === key);
  if (!current) {
    return { ...config, sort: [...config.sort, { key, dir: "asc" }] };
  }
  if (current.dir === "asc") {
    return {
      ...config,
      sort: config.sort.map((entry) =>
        entry.key === key ? { key, dir: "desc" } : entry,
      ),
    };
  }
  return { ...config, sort: config.sort.filter((entry) => entry.key !== key) };
}

/** Eine Auswahl (Status, Zustand …) an- oder abwählen. */
export function toggleValue<T extends string>(list: T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}
