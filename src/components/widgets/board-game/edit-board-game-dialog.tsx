"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/ui/action-dialog";
import { TitleConflictPanel } from "@/components/widgets/board-game/title-conflict-panel";
import { useTitleConflicts } from "@/components/widgets/board-game/use-title-conflicts";
import { updateGameCopy } from "@/lib/ludothek/game-copies";
import { EditBoardGameTitle } from "@/components/widgets/board-game/edit-board-game-title";
import { EditBoardGameExemplar } from "@/components/widgets/board-game/edit-board-game-exemplar";
import {
  boardGameFormToTitleInput,
  boardGameToFormValues,
  type BoardGameFormValues,
  type BoardGameRecord,
} from "@/components/widgets/board-game/board-game-form-values";

/** `id` is the copy being edited, `boardGameId` its title — both get updated. */
export type EditableBoardGame = {
  id: string;
  boardGameId: string;
} & BoardGameRecord;

export function EditBoardGameDialog({ game }: { game: EditableBoardGame }) {
  const [form, setForm] = useState<BoardGameFormValues>(
    boardGameToFormValues(game),
  );

  function patchForm(patch: Partial<BoardGameFormValues>) {
    setForm((prev) => ({ ...prev, ...patch }));
  }

  const titleConflicts = useTitleConflicts({
    boardGameId: game.boardGameId,
    form,
    onChange: patchForm,
  });

  /** Nacheinander: ohne gespeicherten Titel bleibt auch das Exemplar unverändert. */
  async function save() {
    const titleResult = await titleConflicts.save(
      boardGameFormToTitleInput(form),
    );
    if ("error" in titleResult) return titleResult;
    return updateGameCopy(game.id, {
      condition: form.condition || undefined,
      ruleBookLanguages: form.ruleBookLanguages,
    });
  }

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
      contentClassName="sm:max-w-lg"
      submitLabel="Speichern"
      canSubmit={Boolean(form.title.trim()) && !titleConflicts.conflict}
      action={save}
      onReset={() => {
        setForm(boardGameToFormValues(game));
        titleConflicts.reset();
      }}
    >
      <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto pr-1">
        {titleConflicts.conflict ? (
          <TitleConflictPanel
            key={`${titleConflicts.conflict.field}-${titleConflicts.conflict.value}`}
            conflict={titleConflicts.conflict}
            onResolve={titleConflicts.resolve}
          />
        ) : (
          <>
            <EditBoardGameTitle
              idPrefix={`edit-${game.id}`}
              values={form}
              onChange={patchForm}
            />
            <EditBoardGameExemplar
              idPrefix={`edit-${game.id}`}
              values={form}
              onChange={patchForm}
            />
          </>
        )}
      </div>
    </ActionDialog>
  );
}
