/**
 * Konfiguration des Bestands-Exports (#905): welche Spalten in welcher
 * Reihenfolge, welche Exemplare, wie sortiert. Clientsicher (kein Prisma) —
 * Dialog, Direktexport und die Server-Actions teilen sich diese Definition.
 */

import {
  isRecord,
  pickAllowed,
  pickSort,
  pickStandort,
  readStoredConfig,
  storeConfig,
  type ExportStandort,
} from "@/lib/ludothek/export-config-storage";
import type {
  ExportColumnType,
  ExportSortEntry,
} from "@/lib/ludothek/export-table";

export type { ExportColumnType };

export type ExportColumnGroup =
  "exemplar" | "standort" | "pruefung" | "titel" | "statistik";

export const EXPORT_COLUMN_GROUP_LABELS: Record<ExportColumnGroup, string> = {
  exemplar: "Exemplar",
  standort: "Standort und Ausleihe",
  pruefung: "Prüfung",
  titel: "Titel",
  statistik: "Statistik",
};

/** Hinweis hinter dem Gruppennamen, wo die Werte nicht zum Exemplar gehören. */
export const EXPORT_COLUMN_GROUP_NOTES: Partial<
  Record<ExportColumnGroup, string>
> = {
  statistik: "gilt für den Titel, nicht das Exemplar",
};

type ColumnDef = {
  key: string;
  label: string;
  group: ExportColumnGroup;
  type: ExportColumnType;
};

function def<const K extends string>(
  key: K,
  label: string,
  group: ExportColumnGroup,
  type: ExportColumnType = "text",
) {
  return { key, label, group, type } satisfies ColumnDef;
}

/** Alle exportierbaren Werte. Die Reihenfolge hier ist die Anzeigereihenfolge
 * im Dialog, nicht die der CSV (die bestimmt `columns` der Konfiguration). */
export const EXPORT_COLUMNS = [
  def("inventoryNumber", "Inventarnummer", "exemplar", "number"),
  def("status", "Status", "exemplar"),
  def("zustand", "Zustand", "exemplar"),
  def("condition", "Zustandsnotiz", "exemplar"),
  def("value", "Wert des Exemplars", "exemplar", "number"),
  def("acquiredOn", "Erhalten am", "exemplar", "date"),
  def("ruleBookLanguages", "Regelheft-Sprache(n)", "exemplar"),
  def("editionLanguages", "Sprachen der Edition", "exemplar"),
  def("needsCheck", "Prüfung nötig", "exemplar"),
  def("archivedAt", "Deinventarisiert am", "exemplar", "date"),
  def("archivedReason", "Deinventarisierungsgrund", "exemplar"),
  def("createdAt", "Erfasst am", "exemplar", "date"),
  def("portalLink", "Link zur Portalseite", "exemplar"),

  def("location", "Aktueller Ort", "standort"),
  def("responsible", "Verantwortliche Person", "standort"),
  def("loanedBy", "Ausgeliehen von", "standort"),
  def("loanedAt", "Ausgeliehen am", "standort", "date"),
  def("unconfirmed", "Übergabe unbestätigt", "standort"),
  def("lastStoredAt", "Letzte Einlagerung", "standort", "date"),

  def("lastCheckedAt", "Datum letzte Prüfung", "pruefung", "date"),
  def("lastCheckNote", "Letzte Bemerkung der Prüfung", "pruefung"),
  def("lastCheckResult", "Ergebnis letzte Prüfung", "pruefung"),
  def("checkCount", "Anzahl Prüfungen", "pruefung", "number"),

  def("title", "Spielname", "titel"),
  def("secondaryTitle", "Zweittitel", "titel"),
  def("bggId", "BGG-ID", "titel", "number"),
  def("eans", "EAN", "titel"),
  def("kind", "Art", "titel"),
  def("players", "Spieleranzahl", "titel"),
  def("playTime", "Spieldauer (Min.)", "titel", "number"),
  def("weight", "Komplexität", "titel", "number"),
  def("averageRating", "BGG-Bewertung", "titel", "number"),
  def("yearPublished", "Erscheinungsjahr", "titel", "number"),
  def("publisher", "Verlag", "titel"),
  def("author", "Autor", "titel"),
  def("illustrator", "Illustrator", "titel"),
  def("mechanics", "Mechaniken", "titel"),
  def("categories", "Kategorien", "titel"),
  def("languageDependence", "Sprachabhängigkeit", "titel"),
  def("traits", "Eigenschaften", "titel"),
  def("notes", "Titel-Notiz", "titel"),
  def("privateCopyCount", "Anzahl private Exemplare", "titel", "number"),

  def("loanCount", "Ausleihen gesamt", "statistik", "number"),
  def("lastLoanedAt", "Letzte Ausleihe", "statistik", "date"),
  def("titleCopyCount", "Exemplare im Verein", "statistik", "number"),
  def(
    "wantToPlayCount",
    "Möchte-ich-spielen-Markierungen",
    "statistik",
    "number",
  ),
  def("explainerCount", "Erklärbären", "statistik", "number"),
] as const;

export type ExportColumnKey = (typeof EXPORT_COLUMNS)[number]["key"];

export const EXPORT_COLUMN_BY_KEY = new Map<ExportColumnKey, ColumnDef>(
  EXPORT_COLUMNS.map((column) => [column.key, column]),
);

/** Spalten, die Zähler des Titels brauchen (Statistik, private Exemplare) —
 * nur dann lädt der Export sie. */
export const EXPORT_TITLE_COUNTER_KEYS: ExportColumnKey[] = [
  ...EXPORT_COLUMNS.filter((column) => column.group === "statistik").map(
    (column) => column.key,
  ),
  "privateCopyCount",
];

/** Standardauswahl, zugleich die Reihenfolge des Bestands-Exports (#899). */
export const DEFAULT_EXPORT_COLUMNS: ExportColumnKey[] = [
  "inventoryNumber",
  "title",
  "lastCheckedAt",
  "lastCheckNote",
  "location",
  "loanedBy",
  "loanedAt",
  "value",
  "lastStoredAt",
];

// --- Filter ---------------------------------------------------------------

export const EXPORT_STATUS_OPTIONS = [
  { value: "ACTIVE", label: "Aktiv" },
  { value: "MAINTENANCE", label: "Wartung" },
  { value: "DEINVENTARISED", label: "Deinventarisiert" },
] as const;
export type ExportStatus = (typeof EXPORT_STATUS_OPTIONS)[number]["value"];

/** „Ausgeliehen“ umfasst beide Ausleih-Zustände (verfügbar oder nicht). */
export const EXPORT_ZUSTAND_OPTIONS = [
  { value: "frei", label: "Frei" },
  { value: "ausgeliehen", label: "Ausgeliehen" },
  { value: "nicht-erfasst", label: "Nicht erfasst" },
  { value: "ungeklaert", label: "Ungeklärt" },
] as const;
export type ExportZustand = (typeof EXPORT_ZUSTAND_OPTIONS)[number]["value"];

function cycle<const I extends string>(
  id: I,
  label: string,
  states: readonly { value: string; label: string }[],
) {
  return { id, label, states };
}

const WITH_WITHOUT = (noun: string) =>
  [
    { value: "alle", label: "alle" },
    { value: "mit", label: `mit ${noun}` },
    { value: "ohne", label: `ohne ${noun}` },
  ] as const;

/** Durchschaltknöpfe: jeder Klick springt zum nächsten Zustand, der erste
 * („alle“) schränkt nicht ein. */
export const EXPORT_CYCLE_FILTERS = [
  cycle("pruefung", "Prüfung", [
    { value: "alle", label: "alle" },
    { value: "geprueft", label: "geprüft" },
    { value: "ungeprueft", label: "ungeprüft" },
  ]),
  cycle("letztePruefung", "Letzte Prüfung", [
    { value: "alle", label: "alle" },
    { value: "aelter3", label: "älter als 3 Monate" },
    { value: "aelter6", label: "älter als 6 Monate" },
    { value: "aelter12", label: "älter als 12 Monate" },
  ]),
  cycle("ean", "EAN", WITH_WITHOUT("EAN")),
  cycle("bggId", "BGG-ID", WITH_WITHOUT("BGG-ID")),
  cycle("wert", "Wert", WITH_WITHOUT("Wert")),
  cycle("art", "Art", [
    { value: "alle", label: "alle" },
    { value: "spiel", label: "Spiel" },
    { value: "erweiterung", label: "Erweiterung" },
  ]),
] as const;
export type ExportCycleId = (typeof EXPORT_CYCLE_FILTERS)[number]["id"];

export type BestandExportFilters = {
  /** Leer = alle Status. */
  status: ExportStatus[];
  /** Leer = alle Zustände. */
  zustand: ExportZustand[];
  cycles: Record<ExportCycleId, string>;
  /** Exemplare bei einer Person (Halter oder Verwahrer des Regals) oder in
   * einer Aufbewahrungseinheit samt darin liegenden Einheiten; ODER. */
  standort: ExportStandort;
};

export type ExportSort = ExportSortEntry<ExportColumnKey>;

export type BestandExportConfig = {
  columns: ExportColumnKey[];
  filters: BestandExportFilters;
  sort: ExportSort[];
};

export function defaultBestandExportConfig(): BestandExportConfig {
  return {
    columns: [...DEFAULT_EXPORT_COLUMNS],
    filters: {
      status: ["ACTIVE", "MAINTENANCE"],
      zustand: [],
      cycles: Object.fromEntries(
        EXPORT_CYCLE_FILTERS.map((filter) => [filter.id, "alle"]),
      ) as Record<ExportCycleId, string>,
      standort: { memberIds: [], unitIds: [] },
    },
    sort: [],
  };
}

// --- Normalisierung -------------------------------------------------------

/**
 * Macht aus beliebiger Eingabe (gespeicherter Browser-Wert, Action-Argument)
 * eine gültige Konfiguration: Unbekanntes fällt weg, Fehlendes bekommt den
 * Standard. Wirft nie. Spalten dürfen leer sein (Dialog mitten in der Wahl);
 * Sortierungen auf nicht gewählte Spalten fallen weg.
 */
export function normalizeBestandExportConfig(
  input: unknown,
): BestandExportConfig {
  const fallback = defaultBestandExportConfig();
  if (!isRecord(input)) return fallback;

  const columns =
    pickAllowed(
      input.columns,
      EXPORT_COLUMNS.map((column) => column.key),
    ) ?? fallback.columns;

  const filters = isRecord(input.filters) ? input.filters : {};
  const cycles = isRecord(filters.cycles) ? filters.cycles : {};

  return {
    columns,
    filters: {
      status:
        pickAllowed(
          filters.status,
          EXPORT_STATUS_OPTIONS.map((option) => option.value),
        ) ?? fallback.filters.status,
      zustand:
        pickAllowed(
          filters.zustand,
          EXPORT_ZUSTAND_OPTIONS.map((option) => option.value),
        ) ?? fallback.filters.zustand,
      cycles: Object.fromEntries(
        EXPORT_CYCLE_FILTERS.map((filter) => {
          const value = cycles[filter.id];
          const known = filter.states.some((state) => state.value === value);
          return [filter.id, known ? (value as string) : "alle"];
        }),
      ) as Record<ExportCycleId, string>,
      standort: pickStandort(filters.standort),
    },
    sort: pickSort(input.sort, columns),
  };
}

// --- Speicher im Browser --------------------------------------------------

export const BESTAND_EXPORT_STORAGE_KEY = "bestand-export-config";

/** Auf diesem Gerät gespeicherte Konfiguration, sonst die Standard-
 * Konfiguration (auch bei leerer Spaltenwahl). Nur im Browser aufrufen. */
export function readStoredBestandExportConfig(): BestandExportConfig {
  return readStoredConfig(
    BESTAND_EXPORT_STORAGE_KEY,
    normalizeBestandExportConfig,
    defaultBestandExportConfig,
    (config) => config.columns.length > 0,
  );
}

export function storeBestandExportConfig(config: BestandExportConfig): void {
  storeConfig(BESTAND_EXPORT_STORAGE_KEY, config);
}
