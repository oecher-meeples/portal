"use client";

import { caughtActionErrorText } from "@/components/ui/stale-deployment";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { BggComparePanel } from "@/components/widgets/board-game/bgg-compare-panel";
import {
  boardGameFormToTitleInput,
  onlyValidEans,
  type BoardGameFormValues,
} from "@/components/widgets/board-game/board-game-form-values";
import { CopyTitleWithoutBgg } from "@/components/widgets/board-game/copy-title-without-bgg";
import { EditBoardGameTitle } from "@/components/widgets/board-game/edit-board-game-title";
import { MergeBoardGameDialog } from "@/components/widgets/board-game/merge-board-game-dialog";
import { SwapInventoryNumberSuggestion } from "@/components/widgets/board-game/swap-inventory-number-dialog";
import { TitleConflictPanel } from "@/components/widgets/board-game/title-conflict-panel";
import { useTitleConflicts } from "@/components/widgets/board-game/use-title-conflicts";
import type { BggGameData } from "@/lib/bgg/client";
import { compareBoardGameWithBgg } from "@/lib/ludothek/board-game-bgg-compare";
import { previewBggImport } from "@/lib/ludothek/board-games-bgg-import";
import { parseBggId } from "@/lib/ludothek/bgg-id";

/**
 * Der Titelteil beider Bearbeiten-Dialoge („Titel bearbeiten“ und der
 * kombinierte unter `/admin/bestand`, #1058): Felder, BGG-Abgleich,
 * Kollisionsentscheidung samt Zusammenführen, Sperre bei unbekannten
 * Mitwirkenden und die Rückfrage bei ungültiger EAN.
 */
export function useTitleEditor({
  boardGameId,
  storedTitle,
  initialValues,
  onMerged,
}: {
  boardGameId: string;
  storedTitle: string;
  /** Gespeicherter Stand — Startwert des Formulars und Ziel von `reset`. */
  initialValues: () => BoardGameFormValues;
  /** Der bearbeitete Titel kann nach dem Zusammenführen gelöscht sein; der
   * Dialog schließt sich. */
  onMerged: () => void;
}) {
  const [form, setForm] = useState(initialValues);

  function onChange(patch: Partial<BoardGameFormValues>) {
    setForm((prev) => ({ ...prev, ...patch }));
  }

  const [bggData, setBggData] = useState<BggGameData | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [contributorsValid, setContributorsValid] = useState(true);
  const [decidedTitles, setDecidedTitles] = useState<string[]>([]);
  /** Titel, mit dem nach einer Kollision zusammengeführt wird (#892). */
  const [mergeWithId, setMergeWithId] = useState<string | null>(null);
  const conflicts = useTitleConflicts({ boardGameId, form, onChange });

  function resetCompare() {
    setBggData(null);
    setCompareError(null);
  }

  async function compare() {
    const bggId = parseBggId(form.bggId);
    if (!bggId) return;

    setIsComparing(true);
    setCompareError(null);
    try {
      const result = await previewBggImport(bggId);
      if (!result.success) {
        setCompareError(result.error);
        return;
      }
      setBggData(result.data);
    } catch (err) {
      setCompareError(
        caughtActionErrorText(
          err,
          "Die BGG-Daten konnten nicht geladen werden. Bitte erneut versuchen.",
        ),
      );
    } finally {
      setIsComparing(false);
    }
  }

  /** Bei ungültiger EAN (#322) statt des reinen Blockier-Fehlers eine
   * Rückfrage, ob ohne EAN gespeichert werden soll — bestätigt, speichert
   * mit gelöschter EAN; abgebrochen, bleibt der Fehler stehen (Formular
   * offen zur Korrektur). */
  async function save() {
    const input = {
      ...boardGameFormToTitleInput(form),
      keepAsAlternateNames: decidedTitles,
    };
    const result = await conflicts.save(input);
    if (
      result &&
      "invalidEan" in result &&
      result.invalidEan &&
      window.confirm(`${result.error}\n\nEAN löschen und speichern?`)
    ) {
      return conflicts.save({ ...input, eans: onlyValidEans(form.eans) });
    }
    return result;
  }

  function reset() {
    setForm(initialValues());
    resetCompare();
    conflicts.reset();
    setDecidedTitles([]);
    setMergeWithId(null);
  }

  const compareStatus = bggData
    ? compareBoardGameWithBgg(form, bggData)
    : undefined;

  function render({
    idPrefix,
    mechanicsOptions,
  }: {
    idPrefix: string;
    mechanicsOptions?: string[];
  }) {
    return (
      <>
        <div className="flex flex-wrap items-center gap-2">
          {parseBggId(form.bggId) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={bggData ? resetCompare : compare}
              disabled={isComparing}
            >
              {isComparing
                ? "Lade BGG-Daten…"
                : bggData
                  ? "Abgleich schließen"
                  : "Daten mit BGG abgleichen"}
            </Button>
          )}
        </div>
        {compareError && (
          <p className="text-destructive text-sm">{compareError}</p>
        )}

        {conflicts.conflict ? (
          <TitleConflictPanel
            key={`${conflicts.conflict.field}-${conflicts.conflict.value}`}
            conflict={conflicts.conflict}
            onResolve={conflicts.resolve}
            onMerge={() => setMergeWithId(conflicts.conflict!.owner.id)}
            copyAction={
              conflicts.conflict.field === "bggId" && (
                <>
                  <SwapInventoryNumberSuggestion
                    boardGameId={boardGameId}
                    otherBoardGameId={conflicts.conflict.owner.id}
                  />
                  <CopyTitleWithoutBgg sourceId={conflicts.conflict.owner.id} />
                </>
              )
            }
          />
        ) : bggData && compareStatus ? (
          <BggComparePanel
            bggData={bggData}
            form={form}
            compareStatus={compareStatus}
            onChange={onChange}
            onDone={resetCompare}
            onTitlesDecided={(titles) =>
              setDecidedTitles((prev) => [...prev, ...titles])
            }
          />
        ) : (
          <EditBoardGameTitle
            idPrefix={idPrefix}
            values={form}
            onChange={onChange}
            mechanicsOptions={mechanicsOptions}
            compareStatus={compareStatus}
            boardGameId={boardGameId}
            onContributorsValidityChange={setContributorsValid}
          />
        )}
        {mergeWithId && (
          <MergeBoardGameDialog
            boardGameId={boardGameId}
            boardGameTitle={form.title || storedTitle}
            otherId={mergeWithId}
            open
            onOpenChange={(next) => !next && setMergeWithId(null)}
            onMerged={() => {
              onMerged();
              reset();
            }}
          />
        )}
      </>
    );
  }

  return {
    form,
    patchForm: onChange,
    render,
    save,
    reset,
    /** Eine Kollisionsentscheidung ersetzt gerade das Formular. */
    hasConflict: conflicts.conflict !== null,
    canSave:
      form.title.trim().length > 0 && contributorsValid && !conflicts.conflict,
  };
}
