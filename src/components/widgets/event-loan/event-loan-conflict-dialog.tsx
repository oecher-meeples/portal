"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateTime } from "@/lib/utils/format";
import type {
  ConflictChoice,
  EventLoanConflict,
} from "@/components/widgets/event-loan/use-event-loan-issue";

/**
 * Das Exemplar ist laut System schon verliehen (#721): vier Wege hinaus —
 * alte Leihe abschließen oder löschen, stattdessen ein privates Exemplar
 * ausgeben, oder abbrechen.
 */
export function EventLoanConflictDialog({
  conflict,
  pending,
  error,
  onChoose,
  onCancel,
}: {
  conflict: EventLoanConflict | null;
  pending: boolean;
  error: string | null;
  onChoose: (choice: ConflictChoice) => void;
  onCancel: () => void;
}) {
  return (
    <Dialog
      open={conflict !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Exemplar ist bereits verliehen</DialogTitle>
          {conflict && (
            <DialogDescription>
              Seit {formatDateTime(conflict.issuedAt)} ausgegeben von{" "}
              {conflict.issuedByName}. Wie soll es weitergehen?
            </DialogDescription>
          )}
        </DialogHeader>
        {error && <p className="text-destructive text-sm">{error}</p>}
        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => onChoose("close-previous")}
          >
            Alte Ausleihe abschließen, nächste anlegen
          </Button>
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => onChoose("delete-previous")}
          >
            Alte Ausleihe löschen, neu anlegen
          </Button>
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => onChoose("private")}
          >
            Privates Spiel ausgeben
          </Button>
          <Button variant="outline" disabled={pending} onClick={onCancel}>
            Abbrechen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
