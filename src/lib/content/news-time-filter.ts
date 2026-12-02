import type { ContentItem } from "@/lib/content/content-types";

/** Zeitraum der Termin-Ansicht (#910, #976). Beiträge haben keine Auswahl und
 * stehen immer neu nach alt; die Sortierung der Termine folgt dem Zeitraum. */
export type NewsTimeFilter = "bevorstehend" | "vergangen";

export const NEWS_TIME_FILTER_LABELS: Record<NewsTimeFilter, string> = {
  bevorstehend: "Bevorstehend",
  vergangen: "Vergangen",
};

/** So viele kommende Termine zeigt der Abschnitt „Nächste Termine“ in der
 * Ansicht „Alle“, solange der Admin nichts anderes einstellt (#979). */
export const UPCOMING_PREVIEW_COUNT = 3;
export const MIN_UPCOMING_PREVIEW_COUNT = 1;
export const MAX_UPCOMING_PREVIEW_COUNT = 10;

/** Gültige Einstellung: ganze Zahl von 1 bis 10 (#979). */
export function isValidUpcomingPreviewCount(count: number): boolean {
  return (
    Number.isInteger(count) &&
    count >= MIN_UPCOMING_PREVIEW_COUNT &&
    count <= MAX_UPCOMING_PREVIEW_COUNT
  );
}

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
  return filter === "bevorstehend" ? item.date >= today : item.date < today;
}

/** Neu nach alt (stabil, gleiche Tage behalten ihre Reihenfolge). */
export function sortNewestFirst<T extends Pick<ContentItem, "date">>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => b.date.localeCompare(a.date));
}

/** Termine eines Zeitraums: bevorstehend = nächster zuerst, vergangen = zuletzt
 * vergangener zuerst. */
export function applyTimeFilter<T extends Pick<ContentItem, "date">>(
  items: T[],
  filter: NewsTimeFilter,
  today: string = todayKey(),
): T[] {
  const filtered = items.filter((item) =>
    matchesTimeFilter(item, filter, today),
  );
  return filter === "bevorstehend"
    ? [...filtered].sort((a, b) => a.date.localeCompare(b.date))
    : sortNewestFirst(filtered);
}

/** Die nächsten `limit` bevorstehenden Termine, nächster zuerst. */
export function selectUpcoming<T extends Pick<ContentItem, "date">>(
  items: T[],
  today: string = todayKey(),
  limit: number = UPCOMING_PREVIEW_COUNT,
): T[] {
  return applyTimeFilter(items, "bevorstehend", today).slice(0, limit);
}

/** Gruppiert in der gegebenen Reihenfolge nach Monat („Dezember 2026“). */
export function groupByMonth<T extends Pick<ContentItem, "date">>(
  items: T[],
): { key: string; label: string; items: T[] }[] {
  const groups: { key: string; label: string; items: T[] }[] = [];
  for (const item of items) {
    const key = item.date.slice(0, 7);
    const last = groups.at(-1);
    if (last?.key === key) {
      last.items.push(item);
      continue;
    }
    groups.push({
      key,
      label: new Intl.DateTimeFormat("de-DE", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(`${key}-01T00:00:00Z`)),
      items: [item],
    });
  }
  return groups;
}
