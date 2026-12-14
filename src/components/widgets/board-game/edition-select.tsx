"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import { LoadingHint } from "@/components/ui/spinner";
import {
  editionFilterOptions,
  matchesEditionFilter,
  NO_EDITION_FILTER,
} from "@/lib/ludothek/edition-filters";
import {
  getUnsavedBggVersions,
  type UnsavedBggVersionsResult,
} from "@/lib/ludothek/taxonomy/version-actions";
import type { EditionOption } from "@/lib/ludothek/taxonomy/edition-options";
import { selectRelevantVersions } from "@/lib/ludothek/board-game-versions";
import { describeVersion } from "@/lib/ludothek/taxonomy/version-label";
import type { BggVersion } from "@/lib/bgg/client";

/** Wert des Eintrags „Neue Version manuell eingeben“. */
export const NEW_EDITION = "__new__";
const BGG_PREFIX = "bgg:";

export type EditionChoice =
  | { kind: "none" }
  | { kind: "existing"; id: string }
  | { kind: "bgg"; version: BggVersion }
  | { kind: "manual" };

/** Lädt per Server Action die Daten zu `key`, solange `key` gesetzt ist.
 * `loadedFor` ist der Schlüssel der zuletzt abgeschlossenen Abfrage — daraus
 * leitet der Aufrufer „lädt noch" ab, statt im Effect einen Lade-State zu
 * setzen. Fehler lassen den bisherigen Wert stehen und setzen `failed`;
 * `retry` fragt erneut. */
export function useLoadedFor<T>(
  key: string | null,
  load: (key: string) => Promise<T>,
  initial: T,
) {
  const [value, setValue] = useState<T>(initial);
  const [settled, setSettled] = useState({ request: "", failed: false });
  const [attempt, setAttempt] = useState(0);
  const request = `${key}#${attempt}`;

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    load(key)
      .then((loaded) => {
        if (cancelled) return;
        setValue(loaded);
        setSettled({ request, failed: false });
      })
      .catch(() => {
        if (!cancelled) setSettled({ request, failed: true });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `load` ist eine stabile Server Action, neu geladen wird nur bei neuem Schlüssel
  }, [request]);

  const done = settled.request === request;
  return {
    value,
    loadedFor: done ? key : null,
    failed: done && settled.failed,
    retry: () => setAttempt((current) => current + 1),
  };
}

const NOT_LOADED: UnsavedBggVersionsResult = { status: "ok", versions: [] };

/** Noch nicht gespeicherte BGG-Versionen eines Titels; `null` lädt nicht.
 * `notice` sagt, warum (noch) keine in der Liste stehen (#1023). */
export function useUnsavedBggVersions(boardGameId: string | null) {
  const { value, loadedFor, failed, retry } = useLoadedFor(
    boardGameId,
    getUnsavedBggVersions,
    NOT_LOADED,
  );
  const loading = boardGameId !== null && loadedFor !== boardGameId;
  const status = failed ? "error" : value.status;

  let notice: string | null = null;
  if (loading) notice = "Versionen von BGG werden geladen …";
  else if (boardGameId === null) notice = null;
  else if (status === "error") notice = "BGG nicht erreichbar.";
  else if (status === "no-bgg-id") notice = "Titel hat keine BGG-ID.";
  else if (value.versions.length === 0) {
    notice = "Keine weiteren Versionen auf BGG.";
  }

  return {
    versions: status === "ok" ? value.versions : NOT_LOADED.versions,
    loading,
    notice,
    /** Nach einem BGG-Fehler beim erneuten Öffnen noch einmal versuchen. */
    retryIfFailed: () => {
      if (!loading && status === "error") retry();
    },
  };
}

/** Der Hinweis unter dem Feld, beim Laden mit Spinner. */
export function BggVersionsNotice({
  loading,
  notice,
}: {
  loading: boolean;
  notice: string | null;
}) {
  if (!notice) return null;
  if (loading) return <LoadingHint>{notice}</LoadingHint>;
  return <span className="text-muted-foreground text-xs">{notice}</span>;
}

/** Deutsche Versionen zuerst (meist die relevanten), dann der Rest. */
export function germanFirst(versions: BggVersion[]): BggVersion[] {
  const relevant = selectRelevantVersions(versions);
  return [...relevant, ...versions.filter((v) => !relevant.includes(v))];
}

export function bggOptionValue(index: number) {
  return `${BGG_PREFIX}${index}`;
}

function EditionFilterSelect({
  label,
  allLabel,
  value,
  options,
  onChange,
}: {
  label: string;
  allLabel: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <NativeSelect
      aria-label={label}
      size="compact"
      className="max-w-48"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onClear={value ? () => onChange("") : undefined}
      clearLabel={`${label} zurücksetzen`}
    >
      <option value="">{allLabel}</option>
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </NativeSelect>
  );
}

/** Die Versions-Auswahl: ohne, gespeichert, von BGG oder manuell — darüber
 * Filter nach Sprache und Verlag, sobald es etwas zu filtern gibt (#1060).
 * Geteilt zwischen den Exemplar-Dialogen und der Seite „Korrekturen“. */
export function EditionSelect({
  options,
  bggVersions,
  onSelect,
  onFocus,
  bggNotice,
  ...props
}: Omit<
  ComponentProps<typeof NativeSelect>,
  "onSelect" | "onChange" | "onFocus"
> & {
  /** Fokus auf der Auswahl oder einem ihrer Filter. */
  onFocus?: () => void;
  options: EditionOption[];
  /** Bereits sortiert (`germanFirst`), Index = Wert des Eintrags. */
  bggVersions: BggVersion[];
  onSelect: (choice: EditionChoice) => void;
  /** Gesperrter Eintrag statt BGG-Versionen (lädt, keine, Fehler). */
  bggNotice?: string | null;
}) {
  const [filter, setFilter] = useState(NO_EDITION_FILTER);
  const bggEntries = bggVersions.map((version, index) => ({
    version,
    index,
    languages: version.languages,
    publishers: version.publisher,
  }));
  const available = editionFilterOptions([...options, ...bggEntries], filter);
  const filterable =
    filter !== NO_EDITION_FILTER ||
    available.languages.length > 1 ||
    available.publishers.length > 1;
  // Die gewählte Version bleibt sichtbar, auch wenn sie nicht zum Filter passt.
  const shownOptions = options.filter(
    (option) =>
      option.id === props.value || matchesEditionFilter(option, filter),
  );
  const shownBgg = bggEntries.filter(
    (entry) =>
      bggOptionValue(entry.index) === props.value ||
      matchesEditionFilter(entry, filter),
  );

  function handleSelect(next: string) {
    if (next.startsWith(BGG_PREFIX)) {
      const version = bggVersions[Number(next.slice(BGG_PREFIX.length))];
      if (version) onSelect({ kind: "bgg", version });
    } else if (next === NEW_EDITION) onSelect({ kind: "manual" });
    else if (next === "") onSelect({ kind: "none" });
    else onSelect({ kind: "existing", id: next });
  }

  return (
    <div className="flex min-w-0 flex-col gap-1" onFocus={onFocus}>
      {filterable && (
        <div className="flex flex-wrap gap-2">
          <EditionFilterSelect
            label="Sprache filtern"
            allLabel="Alle Sprachen"
            value={filter.language}
            options={available.languages}
            onChange={(language) => setFilter({ ...filter, language })}
          />
          <EditionFilterSelect
            label="Verlag filtern"
            allLabel="Alle Verlage"
            value={filter.publisher}
            options={available.publishers}
            onChange={(publisher) => setFilter({ ...filter, publisher })}
          />
        </div>
      )}
      <NativeSelect
        {...props}
        onChange={(event) => handleSelect(event.target.value)}
      >
        <option value="">Ohne Version</option>
        {shownOptions.length > 0 && (
          <optgroup label="Vorhandene Versionen">
            {shownOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </optgroup>
        )}
        {shownBgg.length > 0 && (
          <optgroup label="Versionen auf BGG">
            {shownBgg.map(({ version, index }) => (
              <option
                key={version.bggVersionId ?? index}
                value={bggOptionValue(index)}
              >
                {describeVersion({
                  publishers: version.publisher,
                  languages: version.languages,
                  yearPublished: version.yearPublished,
                  name: version.name,
                })}
                {version.productCode
                  ? ` — Product Code ${version.productCode}`
                  : ""}
              </option>
            ))}
          </optgroup>
        )}
        {bggNotice && <option disabled>{bggNotice}</option>}
        <option value={NEW_EDITION}>Neue Version manuell eingeben …</option>
      </NativeSelect>
    </div>
  );
}
