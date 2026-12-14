"use client";

import { Field, TextField } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { normaliseDisplayLanguage } from "@/lib/ludothek/edition-language";
import { parseCommaSeparatedList } from "@/lib/ludothek/bgg-id";
import { ContributorNamesField } from "@/components/widgets/board-game/contributor-names-field";
import {
  bggOptionValue,
  BggVersionsNotice,
  EditionSelect,
  germanFirst,
  NEW_EDITION,
  useLoadedFor,
  useUnsavedBggVersions,
  type EditionChoice,
} from "@/components/widgets/board-game/edition-select";
import { getBoardGameEditions } from "@/lib/ludothek/taxonomy/version-actions";
import type { EditionOption } from "@/lib/ludothek/taxonomy/edition-options";
import { versionInputFromBgg } from "@/lib/ludothek/board-game-versions";
import type { BggVersion } from "@/lib/bgg/client";
import {
  versionInputToFormPatch,
  type BoardGameFormValues,
} from "@/components/widgets/board-game/board-game-form-values";

const NO_EDITIONS: EditionOption[] = [];

/**
 * Version (Edition) eines Exemplars — Verlag(e) und Sprache(n). Gehört zum
 * Exemplar, nicht zum Titel: zwei Exemplare desselben Spiels können
 * verschiedene Versionen sein. Ein Dropdown für alles: ohne Version, eine
 * bereits gespeicherte Version des Titels (`boardGameId`), eine Version von
 * BGG oder eine manuell eingegebene. Die BGG-Versionen kommen im
 * Anlegen-Wizard aus der Vorschau (`bggVersions`), sonst lädt das Feld die
 * noch nicht gespeicherten Versionen des Titels selbst von BGG. BGG- und
 * manuelle Versionen bleiben in den Feldern darunter editierbar.
 */
export function EditionFields({
  idPrefix,
  values,
  onChange,
  boardGameId,
  bggVersions,
  onSelectBggVersion,
  withDisplayLanguage = false,
}: {
  idPrefix: string;
  values: BoardGameFormValues;
  onChange: (patch: Partial<BoardGameFormValues>) => void;
  boardGameId?: string;
  bggVersions?: BggVersion[];
  /** Übernimmt eine BGG-Version ins Formular — ohne Angabe nur Verlag,
   * Sprache und Product Code der Version. */
  onSelectBggVersion?: (version: BggVersion) => void;
  /** Bietet bei mehrsprachiger Version die „Angezeigte Sprache“ an (#1063). */
  withDisplayLanguage?: boolean;
}) {
  const { value: options } = useLoadedFor(
    boardGameId ?? null,
    getBoardGameEditions,
    NO_EDITIONS,
  );
  // Im Wizard liefert die Vorschau die BGG-Versionen, sonst fragt das Feld
  // BGG selbst nach den noch nicht gespeicherten Versionen des Titels.
  const loaded = useUnsavedBggVersions(
    boardGameId && bggVersions === undefined ? boardGameId : null,
  );
  const sortedBggVersions = germanFirst(bggVersions ?? loaded.versions);

  const selectedBggIndex =
    values.editionMode === "new" && values.bggVersion?.bggVersionId != null
      ? sortedBggVersions.findIndex(
          (v) => v.bggVersionId === values.bggVersion?.bggVersionId,
        )
      : -1;
  const selectValue =
    values.editionMode === "existing"
      ? values.editionVersionId
      : selectedBggIndex >= 0
        ? bggOptionValue(selectedBggIndex)
        : values.editionMode === "new"
          ? NEW_EDITION
          : "";

  function handleSelect(choice: EditionChoice) {
    if (choice.kind === "bgg") {
      if (onSelectBggVersion) onSelectBggVersion(choice.version);
      else
        onChange(versionInputToFormPatch(versionInputFromBgg(choice.version)));
      return;
    }
    if (choice.kind === "manual") {
      // Manuell: BGG-Bezug lösen, bereits übernommene Angaben bleiben stehen.
      onChange({ editionMode: "new", editionVersionId: "", bggVersion: null });
      return;
    }
    onChange({
      editionMode: choice.kind,
      editionVersionId: choice.kind === "existing" ? choice.id : "",
      bggVersion: null,
    });
  }

  const versionLanguages =
    values.editionMode === "existing"
      ? (options.find((option) => option.id === values.editionVersionId)
          ?.languages ?? [])
      : values.editionMode === "new"
        ? parseCommaSeparatedList(values.editionLanguages)
        : [];

  // Namen aus der BGG-Version tragen eine BGG-ID und werden beim Speichern
  // angelegt — sie sind kein „unbekannter Name".
  const bggPublisherNames =
    values.bggVersion?.publisherLinks.map((link) => link.name) ?? [];

  return (
    <div className="flex flex-col gap-3">
      <Field
        label="Version"
        htmlFor={`${idPrefix}-edition`}
        hint={
          loaded.notice && (
            <BggVersionsNotice
              loading={loaded.loading}
              notice={loaded.notice}
            />
          )
        }
      >
        <EditionSelect
          id={`${idPrefix}-edition`}
          value={selectValue}
          onSelect={handleSelect}
          options={options}
          bggVersions={sortedBggVersions}
          bggNotice={loaded.notice}
          onFocus={loaded.retryIfFailed}
          size="md"
          className="w-full"
        />
      </Field>
      {withDisplayLanguage && versionLanguages.length > 1 && (
        <Field
          label="Angezeigte Sprache"
          htmlFor={`${idPrefix}-display-language`}
          hint="Bestimmt die Flagge am Spieltitel. Deutsch zeigt keine."
        >
          <NativeSelect
            id={`${idPrefix}-display-language`}
            size="md"
            className="w-full"
            value={
              normaliseDisplayLanguage(
                values.displayLanguage,
                versionLanguages,
              ) ?? ""
            }
            onChange={(event) =>
              onChange({ displayLanguage: event.target.value })
            }
          >
            <option value="">Automatisch</option>
            {versionLanguages.map((language) => (
              <option key={language} value={language}>
                {language}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}
      {values.editionMode === "new" && (
        <div className="flex flex-col gap-3 border-l-2 pl-3">
          <div className="flex flex-col gap-1.5">
            <ContributorNamesField
              label="Verlag(e) der Version"
              role="PUBLISHER"
              value={values.publisher}
              onChange={(publisher) => onChange({ publisher })}
              placeholder="z. B. Feuerland Spiele"
              knownNames={bggPublisherNames}
            />
          </div>
          <TextField
            id={`${idPrefix}-edition-languages`}
            label="Sprache(n) der Version"
            value={values.editionLanguages}
            onChange={(event) =>
              onChange({ editionLanguages: event.target.value })
            }
            placeholder="BGG-Name, z. B. English — Deutsch leer lassen"
          />
        </div>
      )}
    </div>
  );
}
