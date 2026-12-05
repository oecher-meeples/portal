"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CopyTitleWithoutBgg } from "@/components/widgets/board-game/copy-title-without-bgg";
import { MergeBoardGameDialog } from "@/components/widgets/board-game/merge-board-game-dialog";
import { SwapInventoryNumberSuggestion } from "@/components/widgets/board-game/swap-inventory-number-dialog";
import { PartyCard } from "@/components/widgets/board-game/title-conflict-panel";
import { TITLE_CONFLICT_FIELD_LABELS } from "@/lib/ludothek/title-conflict-fields";
import type { TitleConflict } from "@/lib/ludothek/title-conflicts";

export type TitleCollision = { boardGameId: string; conflict: TitleConflict };

/**
 * EAN oder BGG-ID gehört schon einem anderen Titel (#1011): beide Titel
 * zeigen, dann zusammenführen oder den Wert verwerfen. Nie automatisch —
 * Fehlscan oder doppelt vergebener Wert sind möglich.
 */
export function TitleCollisionDialog({
  collision: { boardGameId, conflict },
  onClose,
}: {
  collision: TitleCollision;
  /** `merged`: beide Titel sind jetzt einer. */
  onClose: (merged: boolean) => void;
}) {
  const [merging, setMerging] = useState(false);
  const label = TITLE_CONFLICT_FIELD_LABELS[conflict.field];

  return (
    <Dialog open onOpenChange={(open) => !open && onClose(false)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {label} {conflict.value} ist schon vergeben
          </DialogTitle>
          <DialogDescription>
            Sie gehört bereits zu einem anderen Titel und wurde nicht
            gespeichert. Sind beide dasselbe Spiel, führe sie zusammen.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          <PartyCard
            heading="Wird gerade bearbeitet"
            party={conflict.current}
          />
          <PartyCard heading={`Hat die ${label}`} party={conflict.owner} />
        </div>
        {conflict.field === "bggId" && (
          <div className="flex flex-col items-start gap-1">
            <SwapInventoryNumberSuggestion
              boardGameId={boardGameId}
              otherBoardGameId={conflict.owner.id}
            />
            <CopyTitleWithoutBgg
              sourceId={conflict.owner.id}
              onFinished={() => onClose(false)}
            />
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onClose(false)}>
            Verwerfen
          </Button>
          <Button onClick={() => setMerging(true)}>Zusammenführen</Button>
        </DialogFooter>
        {merging && (
          <MergeBoardGameDialog
            boardGameId={boardGameId}
            boardGameTitle={conflict.current.title}
            otherId={conflict.owner.id}
            open
            onOpenChange={setMerging}
            onMerged={() => onClose(true)}
            stayOnPage
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
