"use client";

import type { ComponentType } from "react";
import { DeinventoriseBoardGameDialog } from "@/components/widgets/board-game/deinventorise-board-game-dialog";
import { SwapInventoryNumberDialog } from "@/components/widgets/board-game/swap-inventory-number-dialog";
import { HardDeleteDialog } from "@/components/widgets/board-game/hard-delete-dialog";
import { EditBoardGameExemplarDialog } from "@/components/widgets/board-game/edit-board-game-exemplar-dialog";
import {
  BorrowGameDialog,
  GiveToMeepleDialog,
  ReceiveGameDialog,
  UnitTargetDialog,
} from "@/components/widgets/game-holding/holding-mini-dialogs";
import {
  ExternalGiveDialog,
  LendToMemberDialog,
  RecordCheckDialog,
  RequestCheckDialog,
} from "@/components/widgets/game-holding/copy-extra-dialogs";
import { EventTransferDialog } from "@/components/widgets/game-holding/event-transfer-dialog";
import { ControlledEventLoanDialog } from "@/components/widgets/event-loan/event-loan-dialogs";
import {
  COPY_ACTION_LABELS,
  type CopyActionKey,
  type GameActionsCopy,
} from "@/lib/ludothek/copy-actions";
import { copyLabelFor } from "@/lib/ludothek/copy-label";

/** Mini-Dialoge mit derselben Signatur. */
const SIMPLE_DIALOGS: Partial<
  Record<
    CopyActionKey,
    ComponentType<{
      gameCopyId: string;
      copyLabel?: string;
      open: boolean;
      onOpenChange: (open: boolean) => void;
    }>
  >
> = {
  borrow: BorrowGameDialog,
  "lend-member": LendToMemberDialog,
  give: GiveToMeepleDialog,
  "give-external": ExternalGiveDialog,
  receive: ReceiveGameDialog,
  "check-request": RequestCheckDialog,
};

/**
 * Der geöffnete Dialog einer Exemplar-Aktion — geteilt von `GameActionsMenu`
 * und `GameCopyQuickActions`, damit beide dieselben Dialoge öffnen. Jede
 * Aktion bucht erst nach Bestätigung hier.
 */
export function CopyActionDialog({
  action,
  copy,
  boardGameId,
  boardGameTitle,
  onOpenChange,
}: {
  action: CopyActionKey;
  copy: GameActionsCopy;
  boardGameId: string;
  boardGameTitle: string;
  onOpenChange: (open: boolean) => void;
}) {
  const shared = {
    gameCopyId: copy.id,
    copyLabel: copyLabelFor(copy.inventoryNumber),
    open: true,
    onOpenChange,
  };
  const SimpleDialog = SIMPLE_DIALOGS[action];
  if (SimpleDialog) return <SimpleDialog {...shared} />;

  if (action === "store" || action === "relocate") {
    return <UnitTargetDialog {...shared} action={action} />;
  }

  if (action === "event-add" || action === "event-remove") {
    return copy.event ? (
      <EventTransferDialog {...shared} action={action} event={copy.event} />
    ) : null;
  }

  if (action === "event-issue" || action === "event-return") {
    return copy.event ? (
      <ControlledEventLoanDialog
        direction={action === "event-issue" ? "issue" : "return"}
        eventId={copy.event.eventId}
        gameCopyId={copy.id}
        onClose={() => onOpenChange(false)}
      />
    ) : null;
  }

  if (action === "check-record") {
    return <RecordCheckDialog {...shared} gameTitle={boardGameTitle} />;
  }

  if (action === "condition") {
    return (
      <EditBoardGameExemplarDialog
        copyId={copy.id}
        condition={copy.condition}
        ruleBookLanguages={copy.ruleBookLanguages}
        inventoryNumber={copy.inventoryNumber}
        valueCents={copy.valueCents}
        acquiredOn={copy.acquiredOn}
        boardGameId={boardGameId}
        versionId={copy.versionId}
        displayLanguage={copy.displayLanguage}
        triggerLabel={COPY_ACTION_LABELS.condition}
        open
        onOpenChange={onOpenChange}
      />
    );
  }

  if (action === "swap-inventory-number") {
    return (
      <SwapInventoryNumberDialog copyId={copy.id} onOpenChange={onOpenChange} />
    );
  }

  if (action === "delete") {
    return (
      <HardDeleteDialog
        kind="copy"
        id={copy.id}
        title={boardGameTitle}
        copyLabel={copyLabelFor(copy.inventoryNumber)}
        open
        onOpenChange={onOpenChange}
      />
    );
  }

  return (
    <DeinventoriseBoardGameDialog
      gameId={copy.id}
      gameTitle={boardGameTitle}
      open
      onOpenChange={onOpenChange}
    />
  );
}
