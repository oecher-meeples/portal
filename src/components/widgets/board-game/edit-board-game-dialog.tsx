"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/ui/action-dialog";
import { useTitleEditor } from "@/components/widgets/board-game/use-title-editor";
import { updateGameCopy } from "@/lib/ludothek/game-copies";
import { valueCentsToInput } from "@/lib/ludothek/game-copy-acquisition";
import { EditBoardGameExemplar } from "@/components/widgets/board-game/edit-board-game-exemplar";
import {
  boardGameToFormValues,
  exemplarFormToCopyInput,
  type BoardGameFormValues,
  type BoardGameRecord,
} from "@/components/widgets/board-game/board-game-form-values";

/** `id` is the copy being edited, `boardGameId` its title — both get updated. */
export type EditableBoardGame = {
  id: string;
  boardGameId: string;
  inventoryNumber: number | null;
  valueCents: number | null;
  acquiredOn: string | null;
  versionId: string | null;
} & BoardGameRecord;

function toFormValues(game: EditableBoardGame): BoardGameFormValues {
  return {
    ...boardGameToFormValues(game),
    value: valueCentsToInput(game.valueCents),
    acquiredOn: game.acquiredOn ?? "",
    editionMode: game.versionId ? "existing" : "none",
    editionVersionId: game.versionId ?? "",
  };
}

/** Titel und Exemplar in einem Dialog (`/admin/bestand`). Der Titelteil ist
 * derselbe wie in „Titel bearbeiten“ (#1058). */
export function EditBoardGameDialog({
  game,
  mechanicsOptions,
}: {
  game: EditableBoardGame;
  mechanicsOptions?: string[];
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(() => toFormValues(game));

  function patchForm(patch: Partial<BoardGameFormValues>) {
    setForm((prev) => ({ ...prev, ...patch }));
  }

  const editor = useTitleEditor({
    boardGameId: game.boardGameId,
    storedTitle: game.title,
    form,
    onChange: patchForm,
    onMerged: () => {
      setOpen(false);
      reset();
    },
  });

  function reset() {
    setForm(toFormValues(game));
    editor.reset();
  }

  /** Nacheinander: ohne gespeicherten Titel bleibt auch das Exemplar unverändert. */
  async function save() {
    const titleResult = await editor.save();
    if (titleResult && "error" in titleResult) return titleResult;
    return updateGameCopy(
      game.id,
      exemplarFormToCopyInput(form, game.inventoryNumber?.toString() ?? ""),
    );
  }

  const idPrefix = `edit-${game.id}`;

  return (
    <ActionDialog
      trigger={
        <Button size="sm" variant="ghost">
          <Pencil className="size-4" />
          Bearbeiten
        </Button>
      }
      title="Spiel bearbeiten"
      description="Alle Stammdaten korrigieren, u. a. das automatisch übernommene Erklärvideo."
      contentClassName="sm:max-w-4xl"
      submitLabel="Speichern"
      canSubmit={editor.canSave}
      action={save}
      open={open}
      onOpenChange={setOpen}
      onReset={reset}
    >
      <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto pr-1">
        {editor.render({ idPrefix, mechanicsOptions })}
        {!editor.hasConflict && (
          <EditBoardGameExemplar
            idPrefix={idPrefix}
            boardGameId={game.boardGameId}
            values={form}
            onChange={patchForm}
          />
        )}
      </div>
    </ActionDialog>
  );
}
