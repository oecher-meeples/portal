"use client";

import { caughtActionErrorText } from "@/components/ui/stale-deployment";
import { useEffect, useState } from "react";
import { PlusIcon, SearchIcon, XIcon } from "lucide-react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { LoadingHint, Spinner } from "@/components/ui/spinner";
import { ScanSearchDialog } from "@/components/ui/scan-search-dialog";
import { handleScanEnter } from "@/components/ui/scan-enter";
import { parseScanEntry, shortenScannedText } from "@/lib/short-id/short-id";
import { normaliseEan } from "@/lib/inventory/ean";
import { searchEanForBoardGame } from "@/lib/ludothek/ean-search";
import type { EanSearchResult } from "@/lib/upc-lookup/client";

type SearchOptions = {
  publisher?: string[];
  excludeBoardGameId?: string;
};

const SEARCH_FAILED =
  "Die EAN-Suche ist fehlgeschlagen. Bitte erneut versuchen.";

/** Sucht der Reihe nach mit jedem Titel, bis einer Treffer liefert (#197-
 * Folgeanfrage) — z. B. wenn der (meist englische) Haupttitel nichts findet,
 * aber ein deutscher Alternativname von BGG durchaus im Handel gelistet ist.
 * Bricht bei einem echten API-Fehler sofort ab, statt ihn für jeden weiteren
 * Titel zu wiederholen. */
async function searchWithFallback(titles: string[], options?: SearchOptions) {
  for (const candidate of titles) {
    const trimmed = candidate.trim();
    if (!trimmed) continue;

    const result = await searchEanForBoardGame(trimmed, options);
    if (!result.success) return result;
    if (result.results.length > 0) return result;
  }
  return { success: true as const, results: [] as EanSearchResult[] };
}

/** The EAN list of a title (one EAN per edition) with add/remove, scan and
 * title search (#197, #668). The search only suggests editions — nothing is
 * added until the user ticks it; EANs already owned by another title are
 * shown but not selectable. */
export function EanField({
  idPrefix,
  values,
  onChange,
  fieldClassName,
  title,
  autoSearchOnMount,
  alternateTitles,
  publisherForSorting,
  boardGameId,
  addDraftOnBlur = false,
  hideHint = false,
}: {
  idPrefix: string;
  values: string[];
  onChange: (values: string[]) => void;
  fieldClassName?: string;
  /** Grundlage für die EAN-Suche — ohne Titel bleibt der Such-Button
   * deaktiviert (#197). */
  title?: string;
  /** Löst beim ersten Rendern automatisch eine Suche aus, wenn noch keine EAN
   * hinterlegt ist — nur für Schritt 2 des Anlegen-Wizards (#197), niemals im
   * Titel-Editor, wo das überraschend wäre. */
  autoSearchOnMount?: boolean;
  /** BGGs Alternativnamen (#187) — liefert `title` keinen Treffer, wird der
   * Reihe nach mit jedem dieser Namen weitergesucht (#197-Folgeanfrage). */
  alternateTitles?: string[];
  /** Sortiert Kandidaten mit passendem `brand` nach oben (#205). */
  publisherForSorting?: string[];
  /** Titel im Editor: seine eigenen EANs gelten in den Vorschlägen nicht als vergeben. */
  boardGameId?: string;
  /** Übernimmt die getippte EAN schon beim Verlassen des Feldes (#1011). */
  addDraftOnBlur?: boolean;
  /** Ohne Erklärtext — in Listen, wo er je Zeile wiederholt würde. */
  hideHint?: boolean;
}) {
  const [draft, setDraft] = useState("");
  // Die Suche beim Mount läuft schon beim ersten Rendern.
  const [isSearching, setIsSearching] = useState(() =>
    Boolean(autoSearchOnMount && values.length === 0 && title?.trim()),
  );
  const [candidates, setCandidates] = useState<EanSearchResult[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  /** Fehlgeschlagene Suche, getrennt von „nichts gefunden“ (#1023). */
  const [searchError, setSearchError] = useState<string | null>(null);

  function addEans(added: string[]) {
    const next = [...values];
    for (const raw of added) {
      const ean = normaliseEan(raw);
      if (ean && !next.includes(ean)) next.push(ean);
    }
    onChange(next);
  }

  function toggleCandidate(ean: string, checked: boolean) {
    if (checked) return addEans([ean]);
    onChange(values.filter((value) => value !== ean));
  }

  /** Ein Etikett-Code ist keine EAN — gekürzt stehen lassen und melden. */
  function rejectLabelCode(raw: string) {
    if (!parseScanEntry(raw)) return false;
    const code = shortenScannedText(raw);
    setDraft(code);
    setMessage(`${code} ist ein Etikett-Code, keine EAN.`);
    return true;
  }

  function handleAddDraft() {
    if (!draft.trim() || rejectLabelCode(draft)) return;
    addEans([draft]);
    setDraft("");
    setMessage(null);
  }

  /** Treffer werden nur vorgeschlagen; übernommen wird, was angehakt wird. */
  function applyResults(results: EanSearchResult[]) {
    setCandidates(results.length > 0 ? results : null);
    setMessage(results.length === 0 ? "Keine EAN gefunden." : null);
  }

  async function runSearch(trimmedTitle: string) {
    const result = await searchWithFallback(
      [trimmedTitle, ...(alternateTitles ?? [])],
      {
        publisher: publisherForSorting,
        excludeBoardGameId: boardGameId,
      },
    );
    if (!result.success) {
      setSearchError(result.error);
      return;
    }
    applyResults(result.results);
  }

  async function handleSearch() {
    const trimmedTitle = title?.trim();
    if (!trimmedTitle) return;

    setIsSearching(true);
    setMessage(null);
    setSearchError(null);
    setCandidates(null);
    try {
      await runSearch(trimmedTitle);
    } catch (err) {
      setSearchError(caughtActionErrorText(err, SEARCH_FAILED));
    } finally {
      setIsSearching(false);
    }
  }

  useEffect(() => {
    const trimmedTitle = title?.trim();
    if (!autoSearchOnMount || values.length > 0 || !trimmedTitle) return;

    let cancelled = false;
    searchWithFallback([trimmedTitle, ...(alternateTitles ?? [])], {
      publisher: publisherForSorting,
      excludeBoardGameId: boardGameId,
    })
      .then((result) => {
        if (cancelled) return;
        if (!result.success) {
          setSearchError(result.error);
          return;
        }
        applyResults(result.results);
      })
      .catch((err) => {
        if (!cancelled) {
          setSearchError(caughtActionErrorText(err, SEARCH_FAILED));
        }
      })
      .finally(() => {
        if (!cancelled) setIsSearching(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- läuft nur einmal beim Mount, d. h. genau beim Wechsel zu Schritt 2 (#197)
  }, []);

  return (
    <Field
      label="EANs"
      htmlFor={`${idPrefix}-ean`}
      hint={
        !hideHint && "Eine EAN je Edition. Jede EAN gehört genau einem Titel."
      }
      className={fieldClassName}
    >
      {values.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-label="Hinterlegte EANs">
          {values.map((ean) => (
            <li
              key={ean}
              className="bg-muted/40 flex items-center justify-between gap-2 rounded-md border px-3 py-1.5 text-sm"
            >
              <span className="font-mono">{ean}</span>
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="size-7"
                aria-label={`EAN ${ean} entfernen`}
                onClick={() =>
                  onChange(values.filter((value) => value !== ean))
                }
              >
                <XIcon className="size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <Input
          id={`${idPrefix}-ean`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={addDraftOnBlur ? handleAddDraft : undefined}
          onKeyDown={(event) => handleScanEnter(event, handleAddDraft)}
          placeholder="EAN vom Barcode auf der Schachtel"
        />
        <Button
          type="button"
          size="icon"
          variant="outline"
          aria-label="EAN hinzufügen"
          disabled={!draft.trim()}
          onClick={handleAddDraft}
        >
          <PlusIcon className="size-4" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          aria-label="EAN zum Titel suchen"
          disabled={isSearching || !title?.trim()}
          onClick={handleSearch}
        >
          {isSearching ? <Spinner /> : <SearchIcon className="size-4" />}
        </Button>
        <ScanSearchDialog
          onScanned={(text) => {
            if (!rejectLabelCode(text)) addEans([text]);
          }}
        />
      </div>
      {isSearching && <LoadingHint>Suche läuft …</LoadingHint>}
      {message && <p className="text-muted-foreground text-xs">{message}</p>}
      {searchError && <p className="text-destructive text-xs">{searchError}</p>}
      {candidates && candidates.length > 0 && (
        <fieldset className="flex flex-col gap-1 rounded-md border p-2">
          <legend className="text-muted-foreground px-1 text-xs">
            {candidates.length === 1 ? "1 EAN" : `${candidates.length} EANs`}{" "}
            gefunden — passende auswählen
          </legend>
          {candidates.map((candidate) => (
            <label
              key={candidate.ean}
              className="flex items-start gap-2 text-sm"
            >
              <input
                type="checkbox"
                className="mt-1"
                checked={values.includes(candidate.ean)}
                disabled={Boolean(candidate.takenBy)}
                onChange={(event) =>
                  toggleCandidate(candidate.ean, event.target.checked)
                }
              />
              <span>
                {candidate.title}
                {candidate.year ? ` · ${candidate.year}` : ""}
                {candidate.brand ? ` (${candidate.brand})` : ""} —{" "}
                {candidate.ean}
                {candidate.takenBy && (
                  <span className="text-destructive block text-xs">
                    Bereits vergeben an „{candidate.takenBy}“
                  </span>
                )}
              </span>
            </label>
          ))}
        </fieldset>
      )}
    </Field>
  );
}
