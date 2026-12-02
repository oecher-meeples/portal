import {
  DEFAULT_EXPORT_COLUMNS,
  EXPORT_COLUMNS,
  type BestandExportConfig,
  type ExportColumnKey,
} from "@/lib/ludothek/bestand-export-config";

/**
 * Reine Änderungen an einer `BestandExportConfig` (#905) — was der Dialog bei
 * Klick, Haken und Ziehen mit der Konfiguration macht, damit es testbar ist
 * und die Komponenten schlank bleiben.
 */

/** Neue Spaltenwahl; Sortierungen auf abgewählte Spalten fallen weg. */
export function withColumns(
  config: BestandExportConfig,
  columns: ExportColumnKey[],
): BestandExportConfig {
  return {
    ...config,
    columns,
    sort: config.sort.filter((entry) => columns.includes(entry.key)),
  };
}

/** Haken an einer Spalte: neue Spalten kommen ans Ende, die Reihenfolge der
 * übrigen bleibt. */
export function toggleColumn(
  config: BestandExportConfig,
  key: ExportColumnKey,
): BestandExportConfig {
  return withColumns(
    config,
    config.columns.includes(key)
      ? config.columns.filter((column) => column !== key)
      : [...config.columns, key],
  );
}

export const selectAllColumns = (config: BestandExportConfig) =>
  withColumns(config, [
    ...config.columns,
    ...EXPORT_COLUMNS.map((column) => column.key).filter(
      (key) => !config.columns.includes(key),
    ),
  ]);

export const selectDefaultColumns = (config: BestandExportConfig) =>
  withColumns(config, [...DEFAULT_EXPORT_COLUMNS]);

export const selectNoColumns = (config: BestandExportConfig) =>
  withColumns(config, []);

/** Spalte `from` an die Stelle von Spalte `to` ziehen. */
export function moveColumn(
  config: BestandExportConfig,
  from: ExportColumnKey,
  to: ExportColumnKey,
): BestandExportConfig {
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
export function cycleSort(
  config: BestandExportConfig,
  key: ExportColumnKey,
): BestandExportConfig {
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
