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
  NewsResultsList,
  type NewsViewMode,
} from "@/components/feature/news/news-results-list";
import {
  NEWS_SORT_LABELS,
  NEWS_TIME_FILTER_LABELS,
  applyTimeFilterAndSort,
  type NewsSort,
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

const SORT_OPTIONS: PillOption<NewsSort>[] = (
  Object.keys(NEWS_SORT_LABELS) as NewsSort[]
).map((value) => ({ value, label: NEWS_SORT_LABELS[value] }));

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
}) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [filter, setFilter] = useState<ContentType | "alle">("alle");
  const [onlyInternal, setOnlyInternal] = useState(false);
  const [viewMode, setViewMode] = useState<NewsViewMode>("vorschau");
  const [timeFilter, setTimeFilter] = useState<NewsTimeFilter>("alle");
  const [sort, setSort] = useState<NewsSort>("neueste");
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

  const visible = applyTimeFilterAndSort(
    items
      .filter((item) => !selectedDate || item.date === selectedDate)
      .filter((item) => filter === "alle" || item.type === filter)
      .filter((item) => !onlyInternal || item.internal),
    { time: timeFilter, sort },
  );

  /** „Bevorstehend“ zeigt die nächsten Termine zuerst vor, „Vergangen“ die
   * neuesten — der Nutzer kann die Sortierung danach frei umschalten (#910). */
  function changeTimeFilter(next: NewsTimeFilter) {
    setTimeFilter(next);
    if (next === "bevorstehend") setSort("naechste");
    if (next === "vergangen") setSort("neueste");
  }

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
          <PillToggle
            ariaLabel="Zeitraum"
            options={TIME_FILTER_OPTIONS}
            value={timeFilter}
            onChange={changeTimeFilter}
          />
          <PillToggle
            ariaLabel="Sortierung"
            options={SORT_OPTIONS}
            value={sort}
            onChange={setSort}
          />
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
        <NewsResultsList
          key={`${filter}-${onlyInternal}-${selectedDate ?? ""}-${timeFilter}-${sort}`}
          items={visible}
          viewMode={viewMode}
          canEditPublic={canEditPublic}
          canEditInternal={canEditInternal}
          onLoadMore={handleLoadMore}
          cursor={nextCursor}
          hasMore={hasMore}
          isLoadingMore={isLoadingMore}
        />
        {/* < lg: Kalender nur noch über das Bottom-Sheet oben (s. "Nach
            Datum filtern") erreichbar, nicht mehr zusätzlich hier unten. */}
        <div className="hidden lg:block">
          <NewsCalendar
            items={items}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            icsUrl={icsUrl}
            internalSubscription={internalSubscription}
          />
        </div>
      </div>
    </div>
  );
}
