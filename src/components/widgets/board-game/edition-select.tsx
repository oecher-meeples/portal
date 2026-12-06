"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import {
  editionFilterOptions,
  matchesEditionFilter,
  NO_EDITION_FILTER,
} from "@/lib/ludothek/edition-filters";
import { getUnsavedBggVersions } from "@/lib/ludothek/taxonomy/version-actions";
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
 * setzen. Fehler lassen den bisherigen Wert stehen: beide Listen sind
 * optional, die Auswahl bleibt bedienbar. */
export function useLoadedFor<T>(
  key: string | null,
  load: (key: string) => Promise<T>,
  initial: T,
) {
  const [value, setValue] = useState<T>(initial);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    load(key)
      .then((loaded) => {
        if (!cancelled) setValue(loaded);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadedFor(key);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `load` ist eine stabile Server Action, neu geladen wird nur bei neuem Schlüssel
  }, [key]);

  return { value, loadedFor };
}

const NO_BGG_VERSIONS: BggVersion[] = [];

/** Noch nicht gespeicherte BGG-Versionen eines Titels; `null` lädt nicht. */
export function useUnsavedBggVersions(boardGameId: string | null) {
  const { value, loadedFor } = useLoadedFor(
    boardGameId,
    getUnsavedBggVersions,
    NO_BGG_VERSIONS,
  );
  return {
    versions: value,
    loading: boardGameId !== null && loadedFor !== boardGameId,
  };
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
        <option value={NEW_EDITION}>Neue Version manuell eingeben …</option>
      </NativeSelect>
    </div>
  );
}
