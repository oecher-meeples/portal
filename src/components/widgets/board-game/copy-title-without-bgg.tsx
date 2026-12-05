"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAction } from "@/components/ui/use-action";
import { AddGameCopyDialog } from "@/components/widgets/board-game/add-game-copy-dialog";
import {
  EditBoardGameTitleDialog,
  type EditableBoardGameTitle,
} from "@/components/widgets/board-game/edit-board-game-title-dialog";
import { copyBoardGameTitleWithoutBgg } from "@/lib/ludothek/board-game-title-copy";

/**
 * „Kopie anlegen (ohne BGG)“ (#1069): dupliziert den Titel `sourceId` und
 * öffnet die Kopie im Bearbeiten-Dialog. Danach folgt ihr erstes Exemplar —
 * im Anlegen-Wizard über `onEdited`, sonst im Exemplar-Dialog.
 */
export function CopyTitleWithoutBgg({
  sourceId,
  onEdited,
  onFinished,
}: {
  sourceId: string;
  /** Übernimmt nach dem Bearbeiten-Dialog selbst die Kopie. */
  onEdited?: (copy: { id: string; title: string }) => void;
  /** Auch der Exemplar-Dialog ist geschlossen. */
  onFinished?: () => void;
}) {
  const [copy, setCopy] = useState<EditableBoardGameTitle | null>(null);
  const [step, setStep] = useState<"edit" | "add-copy" | null>(null);
  const { run, pending, error } = useAction({ refresh: false });

  function create() {
    run(async () => {
      const result = await copyBoardGameTitleWithoutBgg(sourceId);
      if (!result.game) return { error: result.error };
      setCopy(result.game);
      setStep("edit");
      return { success: true as const };
    });
  }

  function closeEdit() {
    if (!copy) return;
    if (onEdited) {
      setStep(null);
      onEdited({ id: copy.boardGameId, title: copy.title });
    } else {
      setStep("add-copy");
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending || copy !== null}
        onClick={create}
        className="h-auto py-1.5 whitespace-normal"
      >
        Kopie anlegen (ohne BGG)
      </Button>
      {error && <p className="text-destructive text-sm">{error}</p>}
      {copy && step === "edit" && (
        <EditBoardGameTitleDialog
          game={copy}
          open
          onOpenChange={(open) => !open && closeEdit()}
        />
      )}
      {copy && step === "add-copy" && (
        <AddGameCopyDialog
          boardGameId={copy.boardGameId}
          boardGameTitle={copy.title}
          open
          onOpenChange={(open) => {
            if (open) return;
            setStep(null);
            onFinished?.();
          }}
        />
      )}
    </>
  );
}
