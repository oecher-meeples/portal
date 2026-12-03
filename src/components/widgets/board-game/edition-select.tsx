"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { NativeSelect } from "@/components/ui/native-select";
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

/** Das Dropdown der Versions-Auswahl: ohne, gespeichert, von BGG oder manuell.
 * Geteilt zwischen den Exemplar-Dialogen und der Seite „Korrekturen“. */
export function EditionSelect({
  options,
  bggVersions,
  onSelect,
  ...props
}: Omit<ComponentProps<typeof NativeSelect>, "onSelect" | "onChange"> & {
  options: EditionOption[];
  /** Bereits sortiert (`germanFirst`), Index = Wert des Eintrags. */
  bggVersions: BggVersion[];
  onSelect: (choice: EditionChoice) => void;
}) {
  function handleSelect(next: string) {
    if (next.startsWith(BGG_PREFIX)) {
      const version = bggVersions[Number(next.slice(BGG_PREFIX.length))];
      if (version) onSelect({ kind: "bgg", version });
    } else if (next === NEW_EDITION) onSelect({ kind: "manual" });
    else if (next === "") onSelect({ kind: "none" });
    else onSelect({ kind: "existing", id: next });
  }

  return (
    <NativeSelect
      {...props}
      onChange={(event) => handleSelect(event.target.value)}
    >
      <option value="">Ohne Version</option>
      {options.length > 0 && (
        <optgroup label="Vorhandene Versionen">
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </optgroup>
      )}
      {bggVersions.length > 0 && (
        <optgroup label="Versionen auf BGG">
          {bggVersions.map((version, index) => (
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
  );
}
