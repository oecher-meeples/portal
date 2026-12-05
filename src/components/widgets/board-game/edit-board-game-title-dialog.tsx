"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { useTitleEditor } from "@/components/widgets/board-game/use-title-editor";
import {
  boardGameToFormValues,
  type BoardGameFormValues,
  type BoardGameRecord,
} from "@/components/widgets/board-game/board-game-form-values";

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
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  function patchForm(patch: Partial<BoardGameFormValues>) {
    setForm((prev) => ({ ...prev, ...patch }));
  }

  const editor = useTitleEditor({
    boardGameId: game.boardGameId,
    storedTitle: game.title,
    form,
    onChange: patchForm,
    // Der bearbeitete Titel kann gelöscht sein: Dialog schließen.
    onMerged: () => {
      setOpen(false);
      reset();
    },
  });

  function reset() {
    setForm(toFormValues(game));
    editor.reset();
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
      canSubmit={editor.canSave}
      action={editor.save}
      open={open}
      onOpenChange={setOpen}
      onReset={reset}
    >
      <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto pr-1">
        {editor.render({
          idPrefix: `edit-title-${game.boardGameId}`,
          mechanicsOptions,
        })}
      </div>
    </ActionDialog>
  );
}
