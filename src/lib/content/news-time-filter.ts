import type { ContentItem } from "@/lib/content/content-types";

/** Zeitraum-Filter der Termine-&-Blog-Seite (#910). */
export type NewsTimeFilter = "alle" | "bevorstehend" | "vergangen";

/** Sortierung nach Datum: „Neueste zuerst“ (absteigend) oder „Nächste zuerst“
 * (aufsteigend — „zeige mir die nächsten Events an“). */
export type NewsSort = "neueste" | "naechste";

export const NEWS_TIME_FILTER_LABELS: Record<NewsTimeFilter, string> = {
  alle: "Alle Zeiten",
  bevorstehend: "Bevorstehend",
  vergangen: "Vergangen",
};

export const NEWS_SORT_LABELS: Record<NewsSort, string> = {
  neueste: "Neueste zuerst",
  naechste: "Nächste zuerst",
};

/** „Heute“ als `YYYY-MM-DD` in Europe/Berlin (Einträge tragen reine Tagesdaten). */
export function todayKey(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin",
  }).format(now);
}

/** Bevorstehend = heute oder später; vergangen = vor heute. Ein heutiger
 * Termin gilt noch als bevorstehend. */
export function matchesTimeFilter(
  item: Pick<ContentItem, "date">,
  filter: NewsTimeFilter,
  today: string,
): boolean {
  if (filter === "alle") return true;
  return filter === "bevorstehend" ? item.date >= today : item.date < today;
}

/** Zeitraum filtern und nach Datum sortieren (stabil, gleiche Tage behalten
 * ihre Reihenfolge). */
export function applyTimeFilterAndSort<T extends Pick<ContentItem, "date">>(
  items: T[],
  { time, sort }: { time: NewsTimeFilter; sort: NewsSort },
  today: string = todayKey(),
): T[] {
  const filtered = items.filter((item) => matchesTimeFilter(item, time, today));
  return [...filtered].sort((a, b) =>
    sort === "naechste"
      ? a.date.localeCompare(b.date)
      : b.date.localeCompare(a.date),
  );
}
