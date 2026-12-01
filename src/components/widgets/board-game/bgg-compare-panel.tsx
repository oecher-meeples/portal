"use client";

import {
  CompareRowsPanel,
  NO_VALUE,
  type CompareRow,
} from "@/components/ui/compare-rows-panel";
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
 * zählt aber genauso als erledigt. Kein Sammel-"Übernehmen" nötig, da jede
 * Zeile für sich sofort wirkt — "Fertig" schließt den Abgleich nur noch. Die
 * Zeilen-Oberfläche ist `CompareRowsPanel`, geteilt mit dem Zusammenführen
 * zweier Titel (#892).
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

  const rows: CompareRow[] = allRows
    .filter((row) => !compareStatus[row.field])
    .map((row) => ({
      key: row.field,
      label: row.label,
      leftValue: row.oldValue,
      rightValue: row.newValue,
      onPickRight: row.apply,
      alternatives: row.alternatives?.map((alternative) => ({
        label: alternative.label,
        onPick: alternative.apply,
      })),
      hint: row.hint,
    }));

  /** Beim Titel bleibt jeder zur Wahl stehende Name erhalten (#883). */
  function handleResolved(key: string) {
    if (key === "title") {
      onTitlesDecided(
        [form.title, form.secondaryTitle, bggData.title].filter(Boolean),
      );
    }
  }

  return (
    <CompareRowsPanel
      heading="Abweichungen zu BGG"
      rows={rows}
      leftActionLabel="bisherigen Wert behalten"
      rightActionLabel="BGG-Wert übernehmen"
      emptyText="Keine Abweichungen mehr."
      fillEmptyLabel="Leere Felder überschreiben"
      onRowResolved={handleResolved}
      onDone={onDone}
    />
  );
}
