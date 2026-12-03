"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { TitleConflictPanel } from "@/components/widgets/board-game/title-conflict-panel";
import { useTitleConflicts } from "@/components/widgets/board-game/use-title-conflicts";
import { MergeBoardGameDialog } from "@/components/widgets/board-game/merge-board-game-dialog";
import { previewBggImport } from "@/lib/ludothek/board-games-bgg-import";
import { parseBggId } from "@/lib/ludothek/bgg-id";
import { compareBoardGameWithBgg } from "@/lib/ludothek/board-game-bgg-compare";
import { EditBoardGameTitle } from "@/components/widgets/board-game/edit-board-game-title";
import { BggComparePanel } from "@/components/widgets/board-game/bgg-compare-panel";
import {
  boardGameFormToTitleInput,
  boardGameToFormValues,
  type BoardGameFormValues,
  type BoardGameRecord,
  onlyValidEans,
} from "@/components/widgets/board-game/board-game-form-values";
import type { BggGameData } from "@/lib/bgg/client";

/** Title-level fields only — the exemplar-specific `condition` doesn't apply
 * here, so it's forced to `null` and never submitted (see `EditBoardGameDialog`
 * for the per-copy variant). */
export type EditableBoardGameTitle = {
  boardGameId: string;
} & Omit<BoardGameRecord, "condition" | "ruleBookLanguages">;

function toFormValues(game: EditableBoardGameTitle) {
  return boardGameToFormValues({
    ...game,
    condition: null,
    ruleBookLanguages: [],
  });
}

/** Edits a title's shared fields from the detail page header — for
 * `games:manage` holders only (see #121/#122). */
export function EditBoardGameTitleDialog({
  game,
  mechanicsOptions,
  triggerClassName,
  showLabel = false,
  open: controlledOpen,
  onOpenChange,
}: {
  game: EditableBoardGameTitle;
  /** Von außen gesteuert (z. B. aus einem „…“-Menü), dann ohne Trigger. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Every distinct mechanic already in the Bestand — Autocomplete-Vorschläge
   * für das Mechaniken-Multiselect (#124). */
  mechanicsOptions?: string[];
  /** Overrides the trigger's placement/appearance — e.g. icon-only with
   * hover-revealed label in the cover image's corner (#399). */
  triggerClassName?: string;
  /** Label dauerhaft statt erst beim Hover zeigen — z. B. im Header der
   * Detailseite (#503); in Karten-Overlays bleibt es Icon-only. */
  showLabel?: boolean;
}) {
  const [form, setForm] = useState<BoardGameFormValues>(() =>
    toFormValues(game),
  );
  const [bggCompareData, setBggCompareData] = useState<BggGameData | null>(
    null,
  );
  const [isComparing, setIsComparing] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [contributorsValid, setContributorsValid] = useState(true);
  const [decidedTitles, setDecidedTitles] = useState<string[]>([]);
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  /** Titel, mit dem nach einer Kollision zusammengeführt wird (#892). */
  const [mergeWithId, setMergeWithId] = useState<string | null>(null);

  function patchForm(patch: Partial<BoardGameFormValues>) {
    setForm((prev) => ({ ...prev, ...patch }));
  }

  const titleConflicts = useTitleConflicts({
    boardGameId: game.boardGameId,
    form,
    onChange: patchForm,
  });

  function resetCompare() {
    setBggCompareData(null);
    setCompareError(null);
  }

  async function handleCompareWithBgg() {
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
      setBggCompareData(result.data);
    } catch (err) {
      setCompareError(
        err instanceof Error
          ? err.message
          : "Die BGG-Daten konnten nicht geladen werden. Bitte erneut versuchen.",
      );
    } finally {
      setIsComparing(false);
    }
  }

  const compareStatus = bggCompareData
    ? compareBoardGameWithBgg(form, bggCompareData)
    : undefined;

  /** Bei ungültiger EAN (#322) statt des reinen Blockier-Fehlers eine
   * Rückfrage, ob ohne EAN gespeichert werden soll — bestätigt, speichert
   * mit gelöschter EAN; abgebrochen, bleibt der Fehler stehen (Formular
   * offen zur Korrektur). */
  async function handleUpdate() {
    const input = {
      ...boardGameFormToTitleInput(form),
      keepAsAlternateNames: decidedTitles,
    };
    const result = await titleConflicts.save(input);
    if (
      result &&
      "invalidEan" in result &&
      result.invalidEan &&
      window.confirm(`${result.error}\n\nEAN löschen und speichern?`)
    ) {
      return titleConflicts.save({
        ...input,
        eans: onlyValidEans(form.eans),
      });
    }
    return result;
  }

  function reset() {
    setForm(toFormValues(game));
    resetCompare();
    titleConflicts.reset();
    setDecidedTitles([]);
    setMergeWithId(null);
  }

  return (
    <ActionDialog
      trigger={
        controlledOpen !== undefined ? undefined : (
          <Button
            size="sm"
            variant="outline"
            aria-label="Titel bearbeiten"
            className={cn("group/edit-title gap-1.5", triggerClassName)}
          >
            <Pencil className="size-4" />
            <span
              className={cn(
                !showLabel && "hidden group-hover/edit-title:inline",
              )}
            >
              Titel bearbeiten
            </span>
          </Button>
        )
      }
      title="Titel bearbeiten"
      description="Stammdaten korrigieren, u. a. das automatisch übernommene Erklärvideo."
      contentClassName="sm:max-w-4xl"
      submitLabel="Speichern"
      canSubmit={
        form.title.trim().length > 0 &&
        contributorsValid &&
        !titleConflicts.conflict
      }
      action={handleUpdate}
      open={open}
      onOpenChange={setOpen}
      onReset={reset}
    >
      <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto pr-1">
        <div className="flex flex-wrap items-center gap-2">
          {parseBggId(form.bggId) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={bggCompareData ? resetCompare : handleCompareWithBgg}
              disabled={isComparing}
            >
              {isComparing
                ? "Lade BGG-Daten…"
                : bggCompareData
                  ? "Abgleich schließen"
                  : "Daten mit BGG abgleichen"}
            </Button>
          )}
        </div>
        {compareError && (
          <p className="text-destructive text-sm">{compareError}</p>
        )}

        {titleConflicts.conflict ? (
          <TitleConflictPanel
            key={`${titleConflicts.conflict.field}-${titleConflicts.conflict.value}`}
            conflict={titleConflicts.conflict}
            onResolve={titleConflicts.resolve}
            onMerge={() => setMergeWithId(titleConflicts.conflict!.owner.id)}
          />
        ) : bggCompareData && compareStatus ? (
          <BggComparePanel
            bggData={bggCompareData}
            form={form}
            compareStatus={compareStatus}
            onChange={patchForm}
            onDone={resetCompare}
            onTitlesDecided={(titles) =>
              setDecidedTitles((prev) => [...prev, ...titles])
            }
          />
        ) : (
          <EditBoardGameTitle
            idPrefix={`edit-title-${game.boardGameId}`}
            values={form}
            onChange={patchForm}
            mechanicsOptions={mechanicsOptions}
            compareStatus={compareStatus}
            boardGameId={game.boardGameId}
            onContributorsValidityChange={setContributorsValid}
          />
        )}
      </div>
      {mergeWithId && (
        <MergeBoardGameDialog
          boardGameId={game.boardGameId}
          boardGameTitle={form.title || game.title}
          otherId={mergeWithId}
          open
          onOpenChange={(next) => !next && setMergeWithId(null)}
          // Der bearbeitete Titel kann gelöscht sein: Dialog schließen.
          onMerged={() => {
            setOpen(false);
            reset();
          }}
        />
      )}
    </ActionDialog>
  );
}
