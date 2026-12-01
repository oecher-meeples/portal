/**
 * Konfiguration des Bestands-Exports (#905): welche Spalten in welcher
 * Reihenfolge, welche Exemplare, wie sortiert. Clientsicher (kein Prisma) —
 * Dialog, Direktexport und die Server-Actions teilen sich diese Definition.
 */

export type ExportColumnType = "text" | "number" | "date";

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

  def("loanCount", "Ausleihen gesamt", "statistik", "number"),
  def("lastLoanedAt", "Letzte Ausleihe", "statistik", "date"),
  def("loansMonday", "Ausleihen montags", "statistik", "number"),
  def("loansTuesday", "Ausleihen dienstags", "statistik", "number"),
  def("loansWednesday", "Ausleihen mittwochs", "statistik", "number"),
  def("loansThursday", "Ausleihen donnerstags", "statistik", "number"),
  def("loansFriday", "Ausleihen freitags", "statistik", "number"),
  def("loansSaturday", "Ausleihen samstags", "statistik", "number"),
  def("loansSunday", "Ausleihen sonntags", "statistik", "number"),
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

/** Schlüssel der Statistik-Spalten — nur dann braucht der Export die Zähler
 * der Titel. */
export const EXPORT_STATISTIC_KEYS: ExportColumnKey[] = EXPORT_COLUMNS.filter(
  (column) => column.group === "statistik",
).map((column) => column.key);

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
  standort: { memberIds: string[]; unitIds: string[] };
};

export type ExportSort = { key: ExportColumnKey; dir: "asc" | "desc" };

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

const MAX_IDS = 200;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pickAllowed<T extends string>(
  value: unknown,
  allowed: readonly T[],
): T[] | null {
  if (!Array.isArray(value)) return null;
  return [...new Set(value)].filter((item): item is T =>
    allowed.includes(item as T),
  );
}

function pickIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value)]
    .filter((id): id is string => typeof id === "string" && id.length > 0)
    .slice(0, MAX_IDS);
}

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
  const standort = isRecord(filters.standort) ? filters.standort : {};

  const sort: ExportSort[] = [];
  if (Array.isArray(input.sort)) {
    for (const entry of input.sort) {
      if (!isRecord(entry)) continue;
      const key = entry.key as ExportColumnKey;
      const valid =
        columns.includes(key) &&
        (entry.dir === "asc" || entry.dir === "desc") &&
        !sort.some((existing) => existing.key === key);
      if (valid) sort.push({ key, dir: entry.dir as "asc" | "desc" });
    }
  }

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
      standort: {
        memberIds: pickIds(standort.memberIds),
        unitIds: pickIds(standort.unitIds),
      },
    },
    sort,
  };
}

// --- Speicher im Browser --------------------------------------------------

export const BESTAND_EXPORT_STORAGE_KEY = "bestand-export-config";

/** Auf diesem Gerät gespeicherte Konfiguration, sonst die Standard-
 * Konfiguration. Defekter Wert, leere Spaltenwahl oder gesperrter Speicher
 * fallen still auf den Standard zurück. Nur im Browser aufrufen. */
export function readStoredBestandExportConfig(): BestandExportConfig {
  try {
    const raw = window.localStorage.getItem(BESTAND_EXPORT_STORAGE_KEY);
    if (!raw) return defaultBestandExportConfig();
    const config = normalizeBestandExportConfig(JSON.parse(raw));
    return config.columns.length > 0 ? config : defaultBestandExportConfig();
  } catch {
    return defaultBestandExportConfig();
  }
}

export function storeBestandExportConfig(config: BestandExportConfig): void {
  try {
    window.localStorage.setItem(
      BESTAND_EXPORT_STORAGE_KEY,
      JSON.stringify(config),
    );
  } catch {
    // Privater Modus o. Ä.: der Export selbst funktioniert trotzdem.
  }
}
