import type { LudothekFilters } from "@/lib/ludothek/browser";

/**
 * Zentrale Definition der Ludothek-Filter (#578): Reihenfolge, Label,
 * Standard-Sichtbarkeit und „ist per URL aktiv“. Der Einstellungsdialog und
 * das Filter-Panel lesen daraus — ein neuer Filter wird hier registriert,
 * nicht pro Stelle verdrahtet.
 */
export type LudothekFilterDef = {
  id: string;
  label: string;
  /** Standardmäßig eingeblendet, solange der Nutzer nichts anderes wählt. */
  defaultVisible: boolean;
  /** Nur für Mitglieder (`internal`) vorhanden. */
  internalOnly?: boolean;
  /** Ist der Filter in der URL gesetzt? Dann bleibt er sichtbar (kein unsichtbares Filtern). */
  isActive: (filters: LudothekFilters) => boolean;
};

const set = (...values: unknown[]) => values.some((v) => v !== undefined);

export const LUDOTHEK_FILTER_DEFS = [
  {
    id: "players",
    label: "Spieler",
    defaultVisible: true,
    isActive: (f) => set(f.players),
  },
  {
    id: "duration",
    label: "Dauer",
    defaultVisible: true,
    isActive: (f) => set(f.durationFrom, f.durationTo),
  },
  {
    id: "year",
    label: "Erstveröffentlichung",
    defaultVisible: false,
    isActive: (f) => set(f.yearFrom, f.yearTo),
  },
  {
    id: "rating",
    label: "Bewertung",
    defaultVisible: true,
    isActive: (f) => set(f.ratingFrom, f.ratingTo),
  },
  {
    id: "weight",
    label: "Komplexität",
    defaultVisible: true,
    isActive: (f) => set(f.weightFrom, f.weightTo),
  },
  {
    id: "language",
    label: "Sprachneutralität",
    defaultVisible: false,
    isActive: (f) => set(f.languageDependenceMax),
  },
  {
    id: "publisher",
    label: "Verlag",
    defaultVisible: false,
    isActive: (f) => set(f.publisher),
  },
  {
    id: "author",
    label: "Autor",
    defaultVisible: false,
    isActive: (f) => set(f.author),
  },
  {
    id: "illustrator",
    label: "Illustrator",
    defaultVisible: false,
    isActive: (f) => set(f.illustrator),
  },
  {
    id: "mechanics",
    label: "Mechanik",
    defaultVisible: false,
    isActive: (f) => (f.mechanics?.length ?? 0) > 0,
  },
  {
    id: "categories",
    label: "Kategorie",
    defaultVisible: false,
    isActive: (f) => (f.categories?.length ?? 0) > 0,
  },
  {
    id: "more",
    label: "Weitere Filter",
    defaultVisible: true,
    isActive: (f) =>
      Boolean(f.hideExpansions || f.hasExplainer || f.onlyWithOpenLfg),
  },
  {
    id: "zustand",
    label: "Zustand & Bestand",
    defaultVisible: true,
    internalOnly: true,
    isActive: (f) =>
      Boolean(
        f.zustand || f.onlyLoanedOut || f.atMeepleId || f.showPrivateCollection,
      ),
  },
] as const satisfies readonly LudothekFilterDef[];

export type LudothekFilterId = (typeof LUDOTHEK_FILTER_DEFS)[number]["id"];

export const DEFAULT_VISIBLE_FILTER_IDS: LudothekFilterId[] =
  LUDOTHEK_FILTER_DEFS.filter((def) => def.defaultVisible).map((def) => def.id);

/** Gespeicherte Auswahl prüfen — unbekannte Werte → Standard (z. B. nach Umbenennung). */
export function reviveVisibleFilterIds(stored: unknown): LudothekFilterId[] {
  if (!Array.isArray(stored)) return DEFAULT_VISIBLE_FILTER_IDS;
  const known = new Set<string>(LUDOTHEK_FILTER_DEFS.map((def) => def.id));
  return stored.filter(
    (id): id is LudothekFilterId => typeof id === "string" && known.has(id),
  );
}

/** Die Filter, die gerade verfügbar sind (Mitglieder sehen mehr als Gäste). */
export function availableFilterDefs(
  internal: boolean,
): readonly LudothekFilterDef[] {
  return LUDOTHEK_FILTER_DEFS.filter(
    (def) => internal || !("internalOnly" in def && def.internalOnly),
  );
}

/** Gewählte Filter plus alle per URL aktiven — Letztere bleiben sichtbar. */
export function effectiveVisibleFilterIds(
  selected: readonly LudothekFilterId[],
  filters: LudothekFilters,
  internal: boolean,
): Set<LudothekFilterId> {
  const visible = new Set<LudothekFilterId>();
  for (const def of availableFilterDefs(internal)) {
    if (selected.includes(def.id as LudothekFilterId) || def.isActive(filters))
      visible.add(def.id as LudothekFilterId);
  }
  return visible;
}
