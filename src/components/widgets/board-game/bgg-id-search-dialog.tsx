"use client";

import { caughtActionErrorText } from "@/components/ui/stale-deployment";
import { useRef, useState } from "react";
import { SearchIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { LoadingHint } from "@/components/ui/spinner";
import { BggSearchResultTable } from "@/components/widgets/board-game/bgg-search-result-table";
import { searchBggGamesAction } from "@/lib/ludothek/board-games-bgg-import";
import type { BggSearchResult } from "@/lib/bgg/client";

/** Ab so vielen Treffern gibt es ein Suchfeld über der Liste (#1057). */
const FILTER_FROM = 6;
const NO_RESULTS = "Keine Treffer auf BoardGameGeek gefunden.";

function matches(result: BggSearchResult, filter: string) {
  const term = filter.trim().toLocaleLowerCase("de");
  return `${result.title} ${result.yearPublished ?? ""}`
    .toLocaleLowerCase("de")
    .includes(term);
}

/**
 * Namenssuche-Dialog zum BGG-ID-Feld (#206): Lupen-Icon → Treffer mit Bild,
 * Titel und Jahr → Auswahl per Doppelklick oder Klick + "Übernehmen" setzt nur
 * die BGG-ID ins Feld, kein voller Import. Ohne Treffer lässt sich unter einem
 * anderen Namen suchen (#1059); der Titel des Spiels bleibt dabei unverändert.
 */
export function BggIdSearchDialog({
  title,
  onSelect,
}: {
  title: string;
  onSelect: (bggId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<BggSearchResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [searched, setSearched] = useState(title);
  const [term, setTerm] = useState(title);
  const [filter, setFilter] = useState("");
  const latestSearch = useRef(0);

  async function search(query: string) {
    const run = ++latestSearch.current;
    setSearched(query);
    setTerm(query);
    setFilter("");
    setIsLoading(true);
    setError(null);
    setResults([]);
    setSelectedId(null);
    try {
      const result = await searchBggGamesAction(query);
      if (run !== latestSearch.current) return;
      if (!result.success) {
        setError(result.error);
        return;
      }
      if (result.results.length === 0) {
        setError(NO_RESULTS);
        return;
      }
      setResults(result.results);
    } catch (err) {
      if (run !== latestSearch.current) return;
      setError(
        caughtActionErrorText(
          err,
          "Die BGG-Suche ist fehlgeschlagen. Bitte erneut versuchen.",
        ),
      );
    } finally {
      if (run === latestSearch.current) setIsLoading(false);
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen && title.trim()) void search(title);
  }

  function handleConfirm(bggId: number) {
    onSelect(String(bggId));
    setOpen(false);
  }

  const visible = results.filter((result) => matches(result, filter));
  const selectable = visible.some((result) => result.bggId === selectedId);
  // Auch während der erneuten Suche sichtbar, sonst springt der Dialog.
  const offerNewSearch =
    results.length === 0 && (error !== null || searched !== title);
  const canSearch = !isLoading && term.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label="BGG-ID per Namenssuche finden"
            disabled={!title.trim()}
          >
            <SearchIcon className="size-4" />
          </Button>
        }
      />
      <DialogContent className="ring-border shadow-2xl ring-2 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>BGG-ID auswählen</DialogTitle>
          <DialogDescription>
            Treffer für „{searched}“ auf BoardGameGeek.
          </DialogDescription>
        </DialogHeader>

        {isLoading && <LoadingHint className="text-sm">Suche…</LoadingHint>}
        {error && (
          <p
            className={
              error === NO_RESULTS
                ? "text-muted-foreground text-sm"
                : "text-destructive text-sm"
            }
          >
            {error}
          </p>
        )}

        {offerNewSearch && (
          <div className="flex gap-2">
            <Input
              aria-label="Mit anderem Namen suchen"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                // Enter darf den darunterliegenden Titel-Dialog nicht speichern.
                event.preventDefault();
                event.stopPropagation();
                if (canSearch) void search(term.trim());
              }}
            />
            <Button
              type="button"
              variant="outline"
              disabled={!canSearch}
              onClick={() => void search(term.trim())}
            >
              Suchen
            </Button>
          </div>
        )}

        {results.length >= FILTER_FROM && (
          <SearchInput
            value={filter}
            onChange={setFilter}
            placeholder="Treffer nach Titel oder Jahr filtern …"
          />
        )}
        {results.length > 0 && (
          <BggSearchResultTable
            results={visible}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onConfirm={handleConfirm}
          />
        )}

        <DialogFooter>
          <Button
            type="button"
            disabled={!selectable}
            onClick={() => selectedId !== null && handleConfirm(selectedId)}
          >
            Übernehmen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
