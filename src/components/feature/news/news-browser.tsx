"use client";

import { useState } from "react";
import { CalendarDays, Eye, Rows3 } from "lucide-react";
import {
  CONTENT_TYPE_FILTERS,
  type ContentItem,
  type ContentType,
} from "@/lib/content/content-types";
import { PillToggle, type PillOption } from "@/components/ui/pill-toggle";
import { Button } from "@/components/ui/button";
import {
  BottomSheet,
  BottomSheetTrigger,
  BottomSheetContent,
} from "@/components/ui/bottom-sheet";
import { getContentTypeIcon } from "@/components/entities/content-type-icon";
import { FilterResetRow } from "@/components/ui/filter-reset-row";
import { formatDate } from "@/lib/utils/format";
import { NewsCalendar } from "@/components/feature/news/news-calendar";
import {
  NewsEntries,
  NewsResultsList,
  type NewsViewMode,
} from "@/components/feature/news/news-results-list";
import {
  NEWS_TIME_FILTER_LABELS,
  applyTimeFilter,
  selectUpcoming,
  sortNewestFirst,
  todayKey,
  type NewsTimeFilter,
} from "@/lib/content/news-time-filter";
import { loadMoreNews } from "@/components/feature/news/actions";

/** #576: nur Typen mit mindestens einem für den Betrachter sichtbaren
 * Eintrag (serverseitig gezählt, `findAvailableContentTypes()` — deckt auch
 * #424 ab: für Gäste gibt es keine sichtbaren Umfragen). "Alle" steht
 * immer vorn; bliebe es allein, gibt es keine Leiste (leeres Array). */
function typeFilterOptions(
  availableTypes: ContentType[],
): PillOption<ContentType | "alle">[] {
  const options = CONTENT_TYPE_FILTERS.filter(
    (option) =>
      option.value === "alle" || availableTypes.includes(option.value),
  );
  if (options.length < 2) return [];
  return options.map((option) => ({
    ...option,
    icon: getContentTypeIcon(option.value),
  }));
}

const TIME_FILTER_OPTIONS: PillOption<NewsTimeFilter>[] = (
  Object.keys(NEWS_TIME_FILTER_LABELS) as NewsTimeFilter[]
).map((value) => ({ value, label: NEWS_TIME_FILTER_LABELS[value] }));

const VIEW_MODE_OPTIONS: PillOption<NewsViewMode>[] = [
  { label: "Vorschau", value: "vorschau", icon: Eye },
  { label: "Vollansicht", value: "vollansicht", icon: Rows3 },
];

export function NewsBrowser({
  items: initialItems,
  hasMore: initialHasMore,
  nextCursor: initialNextCursor,
  icsUrl,
  canEditPublic,
  canEditInternal,
  canSeeInternal,
  availableTypes = [],
  internalSubscription,
  calendarSync,
  upcomingCount,
}: {
  items: ContentItem[];
  /** Serverseitige DB-Post-Pagination (#469/#470) — ohne Angabe (z. B. in
   * älteren Tests) wird angenommen, dass `items` bereits alles ist. */
  hasMore?: boolean;
  nextCursor?: string | null;
  icsUrl?: string;
  canEditPublic?: boolean;
  canEditInternal?: boolean;
  canSeeInternal?: boolean;
  /** Typen mit mindestens einem sichtbaren Eintrag (#576). */
  availableTypes?: ContentType[];
  /** Nur für Meeple mit internem Zugriff (#439), siehe `NewsCalendar`. */
  internalSubscription?: { hasToken: boolean };
  /** Stand der Kalender-Synchronisation (#977), siehe `NewsCalendar`. */
  calendarSync?: { lastUpdated: string | null; canRefresh: boolean };
  /** Anzahl der Termine in „Nächste Termine“ unter „Alle“ (#979). */
  upcomingCount?: number;
}) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [filter, setFilter] = useState<ContentType | "alle">("alle");
  const [onlyInternal, setOnlyInternal] = useState(false);
  const [viewMode, setViewMode] = useState<NewsViewMode>("vorschau");
  const [timeFilter, setTimeFilter] = useState<NewsTimeFilter>("bevorstehend");
  // < lg: Kalender steht sonst als Grid-Zweitspalte ganz unten unter der
  // Ergebnisliste — dort stattdessen über ein Bottom-Sheet erreichbar.
  const [calendarSheetOpen, setCalendarSheetOpen] = useState(false);

  // Vom Server initial geladene Seite (#470) — wächst clientseitig, wenn
  // useInfiniteScroll (Server-Request-Modus) das Ende erreicht. Bleibt hier
  // in NewsBrowser (nicht in NewsResultsList), damit die Seite beim
  // Remount von NewsResultsList (Filterwechsel, s. u.) nicht verloren geht.
  const [items, setItems] = useState(initialItems);
  const [hasMore, setHasMore] = useState(initialHasMore ?? false);
  const [nextCursor, setNextCursor] = useState(initialNextCursor ?? null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  async function handleLoadMore(cursor: string) {
    setIsLoadingMore(true);
    try {
      const page = await loadMoreNews(cursor);
      setItems((current) => [...current, ...page.items]);
      setHasMore(page.hasMore);
      setNextCursor(page.nextCursor);
    } finally {
      setIsLoadingMore(false);
    }
  }

  function selectDateAndCloseSheet(date: string | null) {
    setSelectedDate(date);
    setCalendarSheetOpen(false);
  }

  const typeOptions = typeFilterOptions(availableTypes);

  // #976: Die Sortierung ergibt sich aus dem Inhalt. Beiträge stehen neu nach
  // alt, Termine nach Zeitraum; „Alle“ trennt beides in zwei Abschnitte.
  const today = todayKey();
  const matching = items
    .filter((item) => !selectedDate || item.date === selectedDate)
    .filter((item) => filter === "alle" || item.type === filter)
    .filter((item) => !onlyInternal || item.internal);
  const isEvents = filter === "termin";
  const isAll = filter === "alle";
  const events = matching.filter((item) => item.type === "termin");
  const upcoming = isAll
    ? selectedDate
      ? events
      : selectUpcoming(events, today, upcomingCount)
    : [];
  const visible = isEvents
    ? applyTimeFilter(matching, timeFilter, today)
    : sortNewestFirst(
        isAll ? matching.filter((item) => item.type !== "termin") : matching,
      );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          {typeOptions.length > 0 && (
            <PillToggle
              options={typeOptions}
              value={filter}
              onChange={setFilter}
            />
          )}
          {isEvents && (
            <PillToggle
              ariaLabel="Zeitraum"
              options={TIME_FILTER_OPTIONS}
              value={timeFilter}
              onChange={setTimeFilter}
            />
          )}
          <PillToggle
            options={VIEW_MODE_OPTIONS}
            value={viewMode}
            onChange={setViewMode}
          />
          {canSeeInternal && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={onlyInternal}
                onChange={(event) => setOnlyInternal(event.target.checked)}
              />
              Nur interne anzeigen
            </label>
          )}
          <BottomSheet
            open={calendarSheetOpen}
            onOpenChange={setCalendarSheetOpen}
          >
            <BottomSheetTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 lg:hidden"
                />
              }
            >
              <CalendarDays className="size-4" />
              Nach Datum filtern
            </BottomSheetTrigger>
            <BottomSheetContent title="Kalender">
              <NewsCalendar
                items={items}
                selectedDate={selectedDate}
                onSelectDate={selectDateAndCloseSheet}
                icsUrl={icsUrl}
                internalSubscription={internalSubscription}
                sync={calendarSync}
              />
            </BottomSheetContent>
          </BottomSheet>
        </div>
        {selectedDate && (
          <FilterResetRow
            value={formatDate(selectedDate)}
            onReset={() => setSelectedDate(null)}
          />
        )}
      </div>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="flex flex-col gap-6">
          {upcoming.length > 0 && (
            <section
              className="flex flex-col gap-3"
              aria-label="Nächste Termine"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-serif text-lg font-bold">
                  Nächste Termine
                </h2>
                {!selectedDate && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setFilter("termin");
                      setTimeFilter("bevorstehend");
                    }}
                  >
                    Alle Termine
                  </Button>
                )}
              </div>
              <NewsEntries
                items={upcoming}
                viewMode={viewMode}
                canEditPublic={canEditPublic}
                canEditInternal={canEditInternal}
              />
            </section>
          )}
          {isAll && upcoming.length > 0 && (
            <h2 className="font-serif text-lg font-bold">Neueste Beiträge</h2>
          )}
          <NewsResultsList
            key={`${filter}-${onlyInternal}-${selectedDate ?? ""}-${timeFilter}`}
            items={visible}
            viewMode={viewMode}
            canEditPublic={canEditPublic}
            canEditInternal={canEditInternal}
            onLoadMore={handleLoadMore}
            cursor={nextCursor}
            hasMore={hasMore}
            isLoadingMore={isLoadingMore}
            monthHeadings={isEvents}
          />
        </div>
        {/* < lg: Kalender nur noch über das Bottom-Sheet oben (s. "Nach
            Datum filtern") erreichbar, nicht mehr zusätzlich hier unten. */}
        <div className="hidden lg:block">
          <NewsCalendar
            items={items}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            icsUrl={icsUrl}
            internalSubscription={internalSubscription}
            sync={calendarSync}
          />
        </div>
      </div>
    </div>
  );
}
