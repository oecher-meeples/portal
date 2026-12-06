"use client";

import { handleScanEnter } from "@/components/ui/scan-enter";
import { shortenScannedText } from "@/lib/short-id/short-id";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { CoverMedia } from "@/components/ui/cover-media";
import { TextField } from "@/components/ui/field";
import { normaliseEan } from "@/lib/inventory/ean";
import {
  isValidTitleConflictValue,
  TITLE_CONFLICT_FIELD_LABELS,
} from "@/lib/ludothek/title-conflict-fields";
import type {
  TitleConflict,
  TitleConflictParty,
} from "@/lib/ludothek/title-conflicts";
import type { TitleConflictWinner } from "@/components/widgets/board-game/use-title-conflicts";

function inventoryText({ copyCount, inventoryNumbers }: TitleConflictParty) {
  if (copyCount === 0) return "kein Exemplar";
  if (inventoryNumbers.length === 0) return "ohne Inventarnummer";
  return `Inv.-Nr. ${inventoryNumbers.join(", ")}`;
}

/** Ein Titel als Karte mit Bild, Name und Inventarnummern — auch im
 * Zusammenführen-Dialog (#892). Ohne `onPick` ohne Button. */
export function PartyCard({
  heading,
  party,
  buttonLabel,
  onPick,
}: {
  heading: string;
  party: TitleConflictParty;
  buttonLabel?: string;
  onPick?: () => void;
}) {
  return (
    <div className="bg-background flex flex-col items-center gap-2 rounded-md border p-3 text-center">
      <p className="text-muted-foreground text-xs">{heading}</p>
      <CoverMedia
        imageUrl={party.imageUrl}
        alt={party.title}
        aspect="aspect-square"
        fit="contain"
        sizes="128px"
        className="w-32 max-w-full"
      />
      <p className="text-sm font-medium break-words">{party.title}</p>
      <p className="text-muted-foreground text-xs">{inventoryText(party)}</p>
      {onPick && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`${heading}: ${buttonLabel}`}
          onClick={onPick}
          className="mt-auto h-auto py-1.5 whitespace-normal"
        >
          {buttonLabel}
        </Button>
      )}
    </div>
  );
}

/**
 * Kollision bei BGG-ID oder EAN: erst den Gewinner wählen, dann den Wert des
 * Verlierers korrigieren oder entfernen. Der Aufrufer setzt `key` je Kollision.
 */
export function TitleConflictPanel({
  conflict,
  onResolve,
  onMerge,
  copyAction,
}: {
  conflict: TitleConflict;
  /** „Kopie anlegen (ohne BGG)“ bei einer BGG-ID-Kollision (#1069). */
  copyAction?: ReactNode;
  onResolve: (winner: TitleConflictWinner, replacement: string | null) => void;
  /** Dritter Weg (#892): beide Titel sind dasselbe Spiel → zusammenführen. */
  onMerge?: () => void;
}) {
  const [winner, setWinner] = useState<TitleConflictWinner | null>(null);
  const [correction, setCorrection] = useState("");
  const { field, value, current, owner } = conflict;
  const label = TITLE_CONFLICT_FIELD_LABELS[field];
  const loser = winner === "current" ? owner : current;
  const canCorrect =
    isValidTitleConflictValue(field, correction) &&
    normaliseEan(correction) !== value;

  return (
    <div className="bg-muted/30 flex flex-col gap-3 rounded-md border p-3">
      <p className="text-sm font-medium">
        Kollision: {label} {value}
      </p>
      <p className="text-muted-foreground text-sm">
        Diese {label} gehört schon einem anderen Titel, und jede {label} darf es
        nur einmal geben. Wähle, welcher Titel sie bekommt. Beim anderen kannst
        du sie danach korrigieren oder entfernen. Der Titel selbst und seine
        Exemplare bleiben erhalten. Gespeichert wird erst, wenn du anschließend
        auf „Speichern“ klickst.
      </p>

      {winner === null && onMerge && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onMerge}
          className="h-auto self-start py-1.5 whitespace-normal"
        >
          Dasselbe Spiel? Titel zusammenführen
        </Button>
      )}
      {winner === null && copyAction && (
        <div className="flex flex-col items-start gap-1">{copyAction}</div>
      )}
      {winner === null ? (
        <div className="grid grid-cols-2 gap-2">
          <PartyCard
            heading="Wird gerade bearbeitet"
            party={current}
            buttonLabel={`Bekommt die ${label}`}
            onPick={() => setWinner("current")}
          />
          <PartyCard
            heading="Hat sie bisher"
            party={owner}
            buttonLabel={`Behält die ${label}`}
            onPick={() => setWinner("owner")}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm">
            „{loser.title}“ ({inventoryText(loser)}) bekommt die {label} {value}{" "}
            nicht. Trage die richtige {label} ein oder entferne sie.
          </p>
          <TextField
            id="title-conflict-correction"
            label={`Richtige ${label}`}
            inputMode="numeric"
            value={correction}
            onChange={(event) => setCorrection(event.target.value)}
            onKeyDown={(event) =>
              handleScanEnter(event, (text) =>
                setCorrection(shortenScannedText(text)),
              )
            }
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setWinner(null)}
              className="mr-auto"
            >
              Zurück
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onResolve(winner, null)}
            >
              {label} entfernen
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!canCorrect}
              onClick={() =>
                onResolve(winner, shortenScannedText(correction.trim()))
              }
            >
              Korrektur übernehmen
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
