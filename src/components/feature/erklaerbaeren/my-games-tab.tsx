"use client";

import { useEffect, useState } from "react";
import { CoverMedia } from "@/components/ui/cover-media";
import { FilterPill } from "@/components/ui/filter-pill";
import { SearchInput } from "@/components/ui/search-input";
import { useDebouncedValue } from "@/components/ui/use-debounced-value";
import { ExplainerGameRow } from "@/components/feature/erklaerbaeren/explainer-game-row";
import { erklaerbaerenHref } from "@/components/feature/erklaerbaeren/erklaerbaeren-url";
import { searchExplainerCandidatesAction } from "@/lib/explainer/actions";
import type { ExplainerGameRow as Row } from "@/lib/explainer/game-list";
import {
  EXPLAINER_GAME_FILTERS,
  EXPLAINER_GAME_FILTER_HINTS,
  EXPLAINER_GAME_FILTER_LABELS,
  EXPLAINER_GAME_FILTER_SLUGS,
  matchesGameSearch,
  type ExplainerGameFilter,
} from "@/lib/explainer/game-list";

const SEARCH_DELAY_MS = 300;

const EMPTY_TEXT: Record<ExplainerGameFilter, string> = {
  relevant:
    "Noch nichts Relevantes. Suche oben ein Spiel, das du erklären kannst.",
  mine: "Keine eigenen BGG-Spiele importiert.",
  wanted: "Für kein Spiel werden gerade Erklärer gesucht.",
  known: "Du hast noch für kein Spiel ein Niveau eingetragen.",
};

/** Tab 1 „Meine Spiele“ (#663): exklusive Filter, Liste mit Niveau. Die Suche
 * filtert die Liste und bietet darunter weitere Spiele zum Eintragen (#1062). */
export function MyGamesTab({
  games,
  filter,
}: {
  games: Row[];
  filter: ExplainerGameFilter;
}) {
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const visible = games.filter((game) => matchesGameSearch(game, query));

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Filter" className="flex flex-wrap gap-2">
        {EXPLAINER_GAME_FILTERS.map((key) => (
          <FilterPill
            key={key}
            label={EXPLAINER_GAME_FILTER_LABELS[key]}
            active={key === filter}
            href={erklaerbaerenHref({
              filter:
                key === "relevant"
                  ? undefined
                  : EXPLAINER_GAME_FILTER_SLUGS[key],
            })}
          />
        ))}
      </nav>
      <p className="text-muted-foreground -mt-2 text-sm">
        {EXPLAINER_GAME_FILTER_HINTS[filter]}
      </p>

      <SearchInput
        value={query}
        onChange={(value) => {
          setQuery(value);
          setSaved(null);
        }}
        placeholder="Spiel suchen …"
      />
      {saved && (
        <p role="status" className="text-sm font-medium">
          „{saved}“ eingetragen.
        </p>
      )}

      {visible.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {query.trim()
            ? "Kein Spiel in diesem Filter passt zur Suche."
            : EMPTY_TEXT[filter]}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((game) => (
            <ExplainerGameRow
              key={game.boardGameId}
              game={game}
              onLevelSaved={() => setSaved(game.boardGameTitle)}
            />
          ))}
        </ul>
      )}

      {query.trim() && (
        <MoreGames query={query.trim()} listed={games} onSaved={setSaved} />
      )}
    </div>
  );
}

/** Treffer außerhalb der Liste: ein Klick öffnet die Niveauwahl, gespeichert
 * wird erst mit einem gewählten Niveau. */
function MoreGames({
  query,
  listed,
  onSaved,
}: {
  query: string;
  listed: Row[];
  onSaved: (title: string) => void;
}) {
  const [result, setResult] = useState<{ query: string; hits: Row[] }>();
  const [openId, setOpenId] = useState<string | null>(null);
  // Zählt Speicherungen: ein Spiel außerhalb des Filters bleibt hier stehen
  // und muss sein neues Niveau nachladen.
  const [version, setVersion] = useState(0);
  const debounced = useDebouncedValue(query, SEARCH_DELAY_MS);
  const listedKey = listed.map((game) => game.boardGameId).join(",");

  useEffect(() => {
    let cancelled = false;
    void searchExplainerCandidatesAction(
      debounced,
      listedKey ? listedKey.split(",") : [],
    )
      .then((hits) => {
        if (!cancelled) setResult({ query: debounced, hits });
      })
      .catch(() => {
        if (!cancelled) setResult({ query: debounced, hits: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [debounced, listedKey, version]);

  const hits = result?.query === query ? result.hits : null;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-semibold">Weitere Spiele</h2>
      {hits === null ? (
        <p className="text-muted-foreground text-sm">Suche läuft …</p>
      ) : hits.length === 0 ? (
        <p className="text-muted-foreground text-sm">Keine weiteren Treffer.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {hits.map((game) =>
            game.boardGameId === openId ? (
              <ExplainerGameRow
                key={game.boardGameId}
                game={game}
                onLevelSaved={() => {
                  onSaved(game.boardGameTitle);
                  setVersion((value) => value + 1);
                }}
              />
            ) : (
              <li key={game.boardGameId}>
                <button
                  type="button"
                  className="bg-card hover:bg-muted flex w-full items-center gap-3 rounded-md border px-3 py-2 text-left text-sm"
                  onClick={() => setOpenId(game.boardGameId)}
                >
                  <CoverMedia
                    imageUrl={game.imageUrl}
                    alt=""
                    aspect="aspect-square"
                    className="w-10 shrink-0"
                    sizes="40px"
                  />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">
                      {game.boardGameTitle}
                    </span>
                    {game.secondaryTitle && (
                      <span className="text-muted-foreground truncate text-xs">
                        {game.secondaryTitle}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}
