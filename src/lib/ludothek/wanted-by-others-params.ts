import { formatDateMedium } from "@/lib/utils/format";

/** URL-Zustand des LFG-Tabs „Das möchten andere spielen“ (#929) — reine
 * Logik ohne Prisma. */

export const WANTED_SORT_KEYS = [
  "count",
  "rating",
  "loans",
  "copies",
  "recent",
  "title",
] as const;
export type WantedSortKey = (typeof WANTED_SORT_KEYS)[number];
export type WantedSortDir = "asc" | "desc";

/** Fachvokabular: Label je Sortierung. */
export const WANTED_SORT_LABELS: Record<WantedSortKey, string> = {
  count: "Anzahl Meeples",
  rating: "BGG-Wertung",
  loans: "Anzahl Ausleihen",
  copies: "Anzahl Exemplare",
  recent: "Zuletzt ausgeliehen",
  title: "A–Z",
};

export const WANTED_FILTER_KEYS = ["alsoMine", "iOwn", "clubOwns"] as const;
export type WantedFilterKey = (typeof WANTED_FILTER_KEYS)[number];

export const WANTED_FILTER_LABELS: Record<WantedFilterKey, string> = {
  alsoMine: "Interessiert mich auch",
  iOwn: "Spiele, die ich habe",
  clubOwns: "Vereinsspiele",
};

/** Felder, aus denen der Sortierwert einer Karte entsteht (#960). */
export type WantedSortFields = {
  averageRating: number | null;
  loanCount: number;
  copies: number;
  lastLoanedAt: Date | null;
};

/** Wert der aktiven Sortierung für die Zeile über dem Kartentitel. Bei
 * „Anzahl Meeples“ (zeigt das Badge) und A–Z gibt es keinen. */
export function wantedSortValueLabel(
  sort: WantedSortKey,
  fields: WantedSortFields,
): string | null {
  switch (sort) {
    case "rating":
      return fields.averageRating === null
        ? "Keine BGG-Wertung"
        : `BGG-Wertung ${fields.averageRating.toFixed(1).replace(".", ",")}`;
    case "loans":
      return fields.loanCount === 1
        ? "1 Ausleihe"
        : `${fields.loanCount} Ausleihen`;
    case "copies":
      return fields.copies === 1 ? "1 Exemplar" : `${fields.copies} Exemplare`;
    case "recent":
      return fields.lastLoanedAt
        ? `Zuletzt ausgeliehen ${formatDateMedium(fields.lastLoanedAt)}`
        : "Nie ausgeliehen";
    default:
      return null;
  }
}

export const WANTED_PAGE_SIZE = 20;

export type WantedParams = {
  sort: WantedSortKey;
  dir: WantedSortDir;
  filters: Record<WantedFilterKey, boolean>;
  query: string;
  /** Anzahl bereits angezeigter Seiten („Mehr laden“). */
  pages: number;
};

/** Start-Richtung: A–Z aufsteigend, alles andere absteigend (neueste/größte zuerst). */
export function defaultWantedDir(key: WantedSortKey): WantedSortDir {
  return key === "title" ? "asc" : "desc";
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseWantedParams(
  raw: Record<string, string | string[] | undefined>,
): WantedParams {
  const sortRaw = first(raw.sort);
  const sort = WANTED_SORT_KEYS.find((key) => key === sortRaw) ?? "count";
  const dirRaw = first(raw.dir);
  const dir =
    dirRaw === "asc" || dirRaw === "desc" ? dirRaw : defaultWantedDir(sort);
  const pages = Number.parseInt(first(raw.seiten) ?? "1", 10);
  return {
    sort,
    dir,
    filters: {
      alsoMine: first(raw.alsoMine) === "1",
      iOwn: first(raw.iOwn) === "1",
      clubOwns: first(raw.clubOwns) === "1",
    },
    query: first(raw.q)?.trim() ?? "",
    pages: Number.isFinite(pages) ? Math.min(Math.max(pages, 1), 50) : 1,
  };
}

/** Query-String des Tabs; Standardwerte bleiben weg. */
export function wantedHref(params: WantedParams): string {
  const search = new URLSearchParams({ tab: "wunsch" });
  if (params.sort !== "count") search.set("sort", params.sort);
  if (params.dir !== defaultWantedDir(params.sort))
    search.set("dir", params.dir);
  for (const key of WANTED_FILTER_KEYS) {
    if (params.filters[key]) search.set(key, "1");
  }
  if (params.query) search.set("q", params.query);
  if (params.pages > 1) search.set("seiten", String(params.pages));
  return `/lfg?${search.toString()}`;
}
