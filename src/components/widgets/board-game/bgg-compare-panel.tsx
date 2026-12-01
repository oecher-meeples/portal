"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  formatMechanics,
  formatCommaSeparatedList,
} from "@/lib/ludothek/bgg-id";
import { LANGUAGE_DEPENDENCE_LABELS } from "@/lib/ludothek/language-dependence";
import { BOARD_GAME_KIND_LABELS } from "@/lib/ludothek/board-game-kind";
import { BOARD_GAME_TRAIT_FALLBACK_LABELS } from "@/lib/ludothek/board-game-traits";
import type { BggGameData } from "@/lib/bgg/client";
import type { BoardGameFormValues } from "@/components/widgets/board-game/board-game-form-values";
import type { BoardGameCompareField } from "@/lib/ludothek/board-game-bgg-compare";

/** Anzeige eines fehlenden Werts, in beiden Spalten. */
const NO_VALUE = "—";

type DiffRow = {
  field: BoardGameCompareField;
  label: string;
  oldValue: string;
  newValue: string;
  apply: () => void;
  /** Weitere Übernahmen neben „alt oder neu“, jeweils eine eigene Zeile. */
  alternatives?: { label: string; apply: () => void }[];
  hint?: string;
};

/**
 * Rechte Spalte des "Daten mit BGG abgleichen"-Modus (#189) — statt einer
 * Spiegel-Liste aller vergleichbaren Felder zeigt sie nur, was tatsächlich
 * abweicht (`compareStatus`), je Zeile `alter Wert ← / → neuer Wert`. Klick
 * auf eine Seite übernimmt diesen Wert sofort ins Formular und lässt die
 * Zeile verschwinden — "alten Wert behalten" braucht keinen Formular-Patch,
 * zählt aber genauso als erledigt (`resolvedFields`), sonst taucht die Zeile
 * wieder auf. Kein Sammel-"Übernehmen" nötig, da jede Zeile für sich sofort
 * wirkt — "Fertig" schließt den Abgleich nur noch.
 */
export function BggComparePanel({
  bggData,
  form,
  compareStatus,
  onChange,
  onDone,
  onTitlesDecided,
}: {
  bggData: BggGameData;
  form: BoardGameFormValues;
  compareStatus: Record<BoardGameCompareField, boolean>;
  onChange: (patch: Partial<BoardGameFormValues>) => void;
  onDone: () => void;
  /** Alle beim Titel zur Wahl stehenden Namen, gleich welche Entscheidung fiel
   * — was weder primär noch sekundär wird, bleibt Alternativtitel (#883). */
  onTitlesDecided: (titles: string[]) => void;
}) {
  const [resolvedFields, setResolvedFields] = useState<
    Set<BoardGameCompareField>
  >(new Set());

  const allRows: DiffRow[] = [
    {
      field: "title",
      label: "Titel",
      oldValue: form.title || NO_VALUE,
      newValue: bggData.title,
      apply: () => onChange({ title: bggData.title }),
      alternatives: form.title
        ? [
            {
              label: `„${bggData.title}“ primär, „${form.title}“ sekundär`,
              apply: () =>
                onChange({ title: bggData.title, secondaryTitle: form.title }),
            },
            {
              label: `„${form.title}“ primär, „${bggData.title}“ sekundär`,
              apply: () => onChange({ secondaryTitle: bggData.title }),
            },
          ]
        : undefined,
      hint: `${
        form.secondaryTitle
          ? `Bisheriger Sekundärtitel: „${form.secondaryTitle}“. `
          : ""
      }Kein Titel geht verloren: Was weder primär noch sekundär wird, bleibt als Alternativtitel erhalten.`,
    },
    {
      field: "kind",
      label: "Art",
      oldValue: BOARD_GAME_KIND_LABELS[form.kind],
      newValue: BOARD_GAME_KIND_LABELS[bggData.kind],
      apply: () => onChange({ kind: bggData.kind }),
    },
    {
      field: "minPlayers",
      label: "Spieler von",
      oldValue: form.minPlayers || NO_VALUE,
      newValue: bggData.minPlayers?.toString() ?? NO_VALUE,
      apply: () =>
        onChange({ minPlayers: bggData.minPlayers?.toString() ?? "" }),
    },
    {
      field: "maxPlayers",
      label: "Spieler bis",
      oldValue: form.maxPlayers || NO_VALUE,
      newValue: bggData.maxPlayers?.toString() ?? NO_VALUE,
      apply: () =>
        onChange({ maxPlayers: bggData.maxPlayers?.toString() ?? "" }),
    },
    {
      field: "playTimeMinutes",
      label: "Spieldauer (Min.)",
      oldValue: form.playTimeMinutes || NO_VALUE,
      newValue: bggData.playTimeMinutes?.toString() ?? NO_VALUE,
      apply: () =>
        onChange({
          playTimeMinutes: bggData.playTimeMinutes?.toString() ?? "",
        }),
    },
    {
      field: "weight",
      label: "Komplexität (1–5)",
      oldValue: form.weight || NO_VALUE,
      newValue: bggData.weight?.toString() ?? NO_VALUE,
      apply: () => onChange({ weight: bggData.weight?.toString() ?? "" }),
    },
    {
      field: "averageRating",
      label: "Durchschnittliche Bewertung (0–10)",
      oldValue: form.averageRating || NO_VALUE,
      newValue: bggData.averageRating?.toString() ?? NO_VALUE,
      apply: () =>
        onChange({ averageRating: bggData.averageRating?.toString() ?? "" }),
    },
    {
      field: "imageUrl",
      label: "Bild-URL",
      oldValue: form.imageUrl || NO_VALUE,
      newValue: bggData.imageUrl ?? NO_VALUE,
      apply: () => onChange({ imageUrl: bggData.imageUrl ?? "" }),
    },
    {
      field: "mechanics",
      label: "Mechaniken",
      oldValue: form.mechanics || NO_VALUE,
      newValue: bggData.mechanics.join(", ") || NO_VALUE,
      apply: () => onChange({ mechanics: formatMechanics(bggData.mechanics) }),
    },
    {
      field: "categories",
      label: "Kategorien",
      oldValue: form.categories || NO_VALUE,
      newValue: bggData.categories.join(", ") || NO_VALUE,
      apply: () =>
        onChange({ categories: formatCommaSeparatedList(bggData.categories) }),
    },
    {
      field: "description",
      label: "Beschreibung",
      oldValue: form.description || NO_VALUE,
      newValue: bggData.description ?? NO_VALUE,
      apply: () => onChange({ description: bggData.description ?? "" }),
    },
    {
      field: "languageDependence",
      label: "Sprachabhängigkeit",
      oldValue: form.languageDependence
        ? LANGUAGE_DEPENDENCE_LABELS[form.languageDependence]
        : NO_VALUE,
      newValue: bggData.languageDependence
        ? LANGUAGE_DEPENDENCE_LABELS[bggData.languageDependence]
        : NO_VALUE,
      apply: () => onChange({ languageDependence: bggData.languageDependence }),
    },
    {
      field: "traits",
      label: "Traits",
      oldValue:
        form.traits
          .map((trait) => BOARD_GAME_TRAIT_FALLBACK_LABELS[trait])
          .join(", ") || NO_VALUE,
      newValue:
        bggData.traits
          .map((trait) => BOARD_GAME_TRAIT_FALLBACK_LABELS[trait])
          .join(", ") || NO_VALUE,
      apply: () => onChange({ traits: bggData.traits }),
    },
  ];

  const rows = allRows.filter(
    (row) => !compareStatus[row.field] && !resolvedFields.has(row.field),
  );

  function resolve(field: BoardGameCompareField) {
    if (field === "title") {
      onTitlesDecided(
        [form.title, form.secondaryTitle, bggData.title].filter(Boolean),
      );
    }
    setResolvedFields((prev) => new Set(prev).add(field));
  }

  function keepOld(field: BoardGameCompareField) {
    resolve(field);
  }

  function applyAndResolve(field: BoardGameCompareField, apply: () => void) {
    apply();
    resolve(field);
  }

  /** Zeilen, bei denen die Übernahme nichts Vorhandenes überschreibt (#887). */
  const fillableRows = rows.filter(
    (row) => row.oldValue === NO_VALUE && row.newValue !== NO_VALUE,
  );

  function fillEmptyFields() {
    for (const row of fillableRows) applyAndResolve(row.field, row.apply);
  }

  return (
    <div className="bg-muted/30 flex flex-col gap-3 rounded-md border p-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={fillEmptyFields}
        disabled={fillableRows.length === 0}
        className="self-start"
      >
        Leere Felder überschreiben
      </Button>
      <p className="text-sm font-medium">Abweichungen zu BGG</p>

      {rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Keine Abweichungen mehr.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => (
            <li key={row.field} className="flex flex-col gap-1 text-sm">
              <p className="text-muted-foreground text-xs">{row.label}</p>
              <div className="flex items-stretch gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`${row.label}: bisherigen Wert behalten`}
                  onClick={() => keepOld(row.field)}
                  className="h-auto flex-1 justify-start gap-1.5 py-1.5 text-left break-words whitespace-normal"
                >
                  <ArrowLeft className="size-4 shrink-0" />
                  {row.oldValue}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`${row.label}: BGG-Wert übernehmen`}
                  onClick={() => applyAndResolve(row.field, row.apply)}
                  className="h-auto flex-1 justify-end gap-1.5 py-1.5 text-right break-words whitespace-normal"
                >
                  {row.newValue}
                  <ArrowRight className="size-4 shrink-0" />
                </Button>
              </div>
              {row.alternatives?.map((alternative) => (
                <Button
                  key={alternative.label}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => applyAndResolve(row.field, alternative.apply)}
                  className="h-auto py-1.5 break-words whitespace-normal"
                >
                  {alternative.label}
                </Button>
              ))}
              {row.hint && (
                <p className="text-muted-foreground text-xs">{row.hint}</p>
              )}
            </li>
          ))}
        </ul>
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onDone}
        className="self-end"
      >
        Fertig
      </Button>
    </div>
  );
}
