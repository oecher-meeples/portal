"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { IssueCandidate } from "@/lib/events/event-loans-lookup";

export function candidateLabel(candidate: IssueCandidate): string {
  return candidate.kind === "club"
    ? candidate.inventoryNumber
      ? `Verein #${candidate.inventoryNumber}`
      : "Verein"
    : `${candidate.ownerName} · ${candidate.inventoryLabel}`;
}

/** Auswahl des Exemplars bei Titel-Scan (#721): ein Klick gibt es sofort aus. */
export function EventLoanCandidatePicker({
  candidates,
  privateOnly,
  title,
  description = "Ein Klick gibt das Exemplar sofort aus.",
  pending,
  error,
  onPick,
  onCancel,
}: {
  candidates: IssueCandidate[] | null;
  privateOnly: boolean;
  /** Überschreibt die Standardüberschrift (z. B. bei der Rücknahme). */
  title?: string;
  description?: string;
  pending: boolean;
  error: string | null;
  onPick: (candidate: IssueCandidate) => void;
  onCancel: () => void;
}) {
  return (
    <Dialog
      open={candidates !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {title ??
              (privateOnly ? "Privates Exemplar wählen" : "Exemplar wählen")}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-2">
          {candidates?.map((candidate) => (
            <li
              key={
                candidate.kind === "club"
                  ? candidate.gameCopyId
                  : candidate.privateEntryId
              }
            >
              <Button
                variant="outline"
                className="w-full justify-start"
                disabled={pending}
                onClick={() => onPick(candidate)}
              >
                {candidateLabel(candidate)}
              </Button>
            </li>
          ))}
        </ul>
        {error && <p className="text-destructive text-sm">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
