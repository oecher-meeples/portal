/**
 * Konfiguration des CSV-Exports fehlender Daten auf „Korrekturen“ (#1025):
 * welche Lücken, welche Exemplare, welche Spalten, wie sortiert. Clientsicher.
 */
import {
  EXPORT_COLUMN_BY_KEY,
  EXPORT_STATUS_OPTIONS,
  EXPORT_ZUSTAND_OPTIONS,
  type ExportColumnKey,
  type ExportZustand,
} from "@/lib/ludothek/bestand-export-config";
import {
  isRecord,
  pickAllowed,
  pickSort,
  pickStandort,
  readStoredConfig,
  storeConfig,
  type ExportStandort,
} from "@/lib/ludothek/export-config-storage";
import { addColumns } from "@/lib/ludothek/export-edit";
import type {
  ExportColumnType,
  ExportSortEntry,
} from "@/lib/ludothek/export-table";
import type { MissingKey } from "@/lib/ludothek/missing-data";

/** Spalten, deren Werte der Bestands-Export schon kennt. */
type SharedColumnKey = Extract<
  ExportColumnKey,
  | "inventoryNumber"
  | "title"
  | "bggId"
  | "eans"
  | "ruleBookLanguages"
  | "location"
  | "responsible"
  | "portalLink"
  | "secondaryTitle"
  | "kind"
  | "status"
  | "zustand"
  | "condition"
  | "value"
  | "acquiredOn"
  | "lastCheckedAt"
>;

export type KorrekturenColumnKey = SharedColumnKey | "edition";

type Column = {
  key: KorrekturenColumnKey;
  label: string;
  type: ExportColumnType;
};

function shared(key: SharedColumnKey): Column {
  const { label, type } = EXPORT_COLUMN_BY_KEY.get(key)!;
  return { key, label, type };
}

const DEFAULT_COLUMNS: Column[] = [
  shared("inventoryNumber"),
  shared("title"),
  shared("bggId"),
  shared("eans"),
  { key: "edition", label: "Edition/Version", type: "text" },
  shared("ruleBookLanguages"),
  shared("location"),
  shared("responsible"),
  shared("portalLink"),
];

export const KORREKTUREN_COLUMNS: readonly Column[] = [
  ...DEFAULT_COLUMNS,
  shared("secondaryTitle"),
  shared("kind"),
  shared("status"),
  shared("zustand"),
  shared("condition"),
  shared("value"),
  shared("acquiredOn"),
  shared("lastCheckedAt"),
];

export const KORREKTUREN_COLUMN_BY_KEY = new Map(
  KORREKTUREN_COLUMNS.map((column) => [column.key, column]),
);

export const DEFAULT_KORREKTUREN_COLUMNS = DEFAULT_COLUMNS.map(
  (column) => column.key,
);

function criterion(
  value: MissingKey,
  label: string,
  column: KorrekturenColumnKey,
  isDefault = true,
) {
  return { value, label, column, isDefault };
}

/** Die wählbaren Lücken. `column` macht die Lücke in der Datei sichtbar. */
export const MISSING_CRITERIA = [
  criterion("bggId", "BGG-ID", "bggId"),
  criterion("ean", "EAN", "eans"),
  criterion("inventoryNumber", "Inventarnummer", "inventoryNumber"),
  criterion("version", "Version", "edition"),
  criterion("language", "Regelheft-Sprache", "ruleBookLanguages"),
  criterion("location", "Standort", "location"),
  criterion("value", "Wert", "value", false),
  criterion("acquiredOn", "Erhalten am", "acquiredOn", false),
  criterion("neverChecked", "Nie geprüft", "lastCheckedAt", false),
];

export const ALL_CRITERIA = MISSING_CRITERIA.map((entry) => entry.value);
export const DEFAULT_CRITERIA = MISSING_CRITERIA.filter(
  (entry) => entry.isDefault,
).map((entry) => entry.value);

/** Deinventarisierte Exemplare gehören nie dazu. */
export const KORREKTUREN_STATUS_OPTIONS = EXPORT_STATUS_OPTIONS.filter(
  (option) => option.value !== "DEINVENTARISED",
) as readonly { value: "ACTIVE" | "MAINTENANCE"; label: string }[];

export const KORREKTUREN_ART_STATES = [
  { value: "alle", label: "alle" },
  { value: "spiel", label: "Spiel" },
  { value: "erweiterung", label: "Erweiterung" },
] as const;
export type KorrekturenArt = (typeof KORREKTUREN_ART_STATES)[number]["value"];

export const KORREKTUREN_SORT_OPTIONS = [
  { value: "title", label: "Spielname" },
  { value: "inventoryNumber", label: "Inventarnummer" },
  { value: "responsible", label: "Verantwortliche Person" },
] as const;
export type KorrekturenSortBy =
  (typeof KORREKTUREN_SORT_OPTIONS)[number]["value"];

export type KorrekturenFilters = {
  /** Leer = beide. */
  status: ("ACTIVE" | "MAINTENANCE")[];
  /** Leer = alle Zustände. */
  zustand: ExportZustand[];
  art: KorrekturenArt;
  standort: ExportStandort;
};

export type KorrekturenExportConfig = {
  columns: KorrekturenColumnKey[];
  /** Zwischen den Lücken gilt ODER. */
  criteria: MissingKey[];
  filters: KorrekturenFilters;
  /** Auswahlfeld „Sortieren nach“. */
  sortBy: KorrekturenSortBy;
  /** Klicks auf die Kopfzeile; sie gehen dem Auswahlfeld vor. */
  sort: ExportSortEntry<KorrekturenColumnKey>[];
};

export function defaultKorrekturenFilters(): KorrekturenFilters {
  return {
    status: ["ACTIVE", "MAINTENANCE"],
    zustand: [],
    art: "alle",
    standort: { memberIds: [], unitIds: [] },
  };
}

export function defaultKorrekturenExportConfig(): KorrekturenExportConfig {
  return {
    columns: [...DEFAULT_KORREKTUREN_COLUMNS],
    criteria: [...DEFAULT_CRITERIA],
    filters: defaultKorrekturenFilters(),
    sortBy: "title",
    sort: [],
  };
}

/** Neue Lückenwahl; neu eingeschaltete Lücken bringen ihre Spalte mit. */
export function withCriteria(
  config: KorrekturenExportConfig,
  criteria: MissingKey[],
): KorrekturenExportConfig {
  const columns = MISSING_CRITERIA.filter(
    (entry) =>
      criteria.includes(entry.value) && !config.criteria.includes(entry.value),
  ).map((entry) => entry.column);
  return { ...addColumns(config, columns), criteria };
}

/** Eine neue Wahl im Auswahlfeld ersetzt die Kopfzeilen-Sortierungen. */
export function withSortBy(
  config: KorrekturenExportConfig,
  sortBy: KorrekturenSortBy,
): KorrekturenExportConfig {
  return { ...config, sortBy, sort: [] };
}

function pickOne<T extends string>(
  value: unknown,
  options: readonly { value: T }[],
  fallback: T,
): T {
  return options.some((option) => option.value === value)
    ? (value as T)
    : fallback;
}

/** Macht aus beliebiger Eingabe eine gültige Konfiguration; wirft nie. */
export function normalizeKorrekturenExportConfig(
  input: unknown,
): KorrekturenExportConfig {
  const fallback = defaultKorrekturenExportConfig();
  if (!isRecord(input)) return fallback;
  const filters = isRecord(input.filters) ? input.filters : {};
  const columns =
    pickAllowed(
      input.columns,
      KORREKTUREN_COLUMNS.map((column) => column.key),
    ) ?? fallback.columns;

  return {
    columns,
    criteria: pickAllowed(input.criteria, ALL_CRITERIA) ?? fallback.criteria,
    filters: {
      status:
        pickAllowed(
          filters.status,
          KORREKTUREN_STATUS_OPTIONS.map((option) => option.value),
        ) ?? fallback.filters.status,
      zustand:
        pickAllowed(
          filters.zustand,
          EXPORT_ZUSTAND_OPTIONS.map((option) => option.value),
        ) ?? fallback.filters.zustand,
      art: pickOne(filters.art, KORREKTUREN_ART_STATES, "alle"),
      standort: pickStandort(filters.standort),
    },
    sortBy: pickOne(input.sortBy, KORREKTUREN_SORT_OPTIONS, "title"),
    sort: pickSort(input.sort, columns),
  };
}

export const KORREKTUREN_EXPORT_STORAGE_KEY = "korrekturen-export-config";

export function readStoredKorrekturenExportConfig(): KorrekturenExportConfig {
  return readStoredConfig(
    KORREKTUREN_EXPORT_STORAGE_KEY,
    normalizeKorrekturenExportConfig,
    defaultKorrekturenExportConfig,
    (config) => config.columns.length > 0 && config.criteria.length > 0,
  );
}

export function storeKorrekturenExportConfig(
  config: KorrekturenExportConfig,
): void {
  storeConfig(KORREKTUREN_EXPORT_STORAGE_KEY, config);
}
