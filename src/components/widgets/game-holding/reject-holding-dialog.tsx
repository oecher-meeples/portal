"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { rejectOwnHolding } from "@/lib/ludothek/holding-dispute-actions";

/** „Ablehnen": ich habe das Spiel nicht erhalten (#856). */
export function RejectHoldingDialog({
  holdingId,
  gameTitle,
}: {
  holdingId: string;
  gameTitle: string;
}) {
  const [reason, setReason] = useState("");
  return (
    <ActionDialog
      refresh
      trigger={
        <Button size="sm" variant="outline">
          Ablehnen
        </Button>
      }
      title={`Ablehnen · ${gameTitle}`}
      description="Du hast das Spiel nicht erhalten. Es wird zurückgebucht, gilt als ungeklärt, und der Spielewart sucht es."
      submitLabel="Ablehnen"
      action={() => rejectOwnHolding(holdingId, reason)}
      onReset={() => setReason("")}
    >
      <TextAreaField
        id={`reject-${holdingId}`}
        label="Begründung (freiwillig)"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
    </ActionDialog>
  );
}
