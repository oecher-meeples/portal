"use client";

import { useState } from "react";
import { LoanHintDetails } from "@/components/entities/loan-hint-details";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAction } from "@/components/ui/use-action";
import { PruefbogenPanel } from "@/components/widgets/game-copy-check/pruefbogen-panel";
import { issueEventLoanAction } from "@/lib/events/event-loan-actions";
import type { EventLoanTarget } from "@/lib/events/event-loan-open";
import {
  confirmReturnedCopyAction,
  eventReturnStateAction,
  finishEventReturnAction,
  reportReturnedCopyDefectAction,
} from "@/lib/events/event-return-actions";
import type { LoanHint } from "@/lib/ludothek/loan-hint-types";
import type { IssuedTitle } from "@/components/widgets/event-loan/use-event-loan-issue";

type Returned = {
  target: EventLoanTarget;
  title: IssuedTitle;
  /** `null`, solange die Hinweise laden. */
  state: { hint: LoanHint; reissuable: boolean } | null;
  checking: boolean;
};

/**
 * Nach einer Event-Rückgabe (#1079): „Weiter“, „Kontrolle einreichen“ oder
 * „Wieder ausgeben“. Die Rückgabe ist da schon gebucht.
 */
export function useEventReturnFollowUp(
  eventId: string,
  options?: { onReissued?: (title: IssuedTitle) => void },
) {
  const [returned, setReturned] = useState<Returned | null>(null);
  const { run, pending, error, setError } = useAction();

  async function load(target: EventLoanTarget) {
    await run(async () => {
      const result = await eventReturnStateAction(eventId, target);
      const state = "value" in result ? result.value : undefined;
      if (!state) return { error: result.error ?? "Unbekannter Fehler." };
      setReturned((current) => current && { ...current, state });
    });
  }

  function open(target: EventLoanTarget, title: IssuedTitle) {
    setReturned({ target, title, state: null, checking: false });
    void load(target);
  }

  async function close() {
    setReturned(null);
    setError(null);
    await finishEventReturnAction(eventId);
  }

  async function reissue() {
    if (!returned) return;
    const { target } = returned;
    await run(async () => {
      const result = await issueEventLoanAction(eventId, target);
      if ("error" in result) return { error: result.error };
      if ("conflict" in result) {
        return { error: "Dieses Exemplar ist bereits verliehen." };
      }
      setReturned(null);
      options?.onReissued?.(result.title);
    });
  }

  function setChecking(checking: boolean) {
    setReturned((current) => current && { ...current, checking });
  }

  function checked() {
    if (!returned) return;
    setChecking(false);
    void load(returned.target);
  }

  return {
    open,
    /** Titel der offenen Rückgabe — `null`, wenn kein Dialog offen ist. */
    openTitle: returned?.title.title ?? null,
    dialog: {
      eventId,
      returned,
      pending,
      error,
      onClose: () => void close(),
      onReissue: () => void reissue(),
      onCheck: () => setChecking(true),
      onCancelCheck: () => setChecking(false),
      onChecked: checked,
    },
  };
}

/** Ohne `onOpenChange` und Schließen-Knopf: die nächste Handlung wird gewählt. */
export function EventReturnFollowUpDialog({
  eventId,
  returned,
  pending,
  error,
  onClose,
  onReissue,
  onCheck,
  onCancelCheck,
  onChecked,
}: ReturnType<typeof useEventReturnFollowUp>["dialog"]) {
  if (!returned) return null;
  const { target, title, state, checking } = returned;
  const gameCopyId = "gameCopyId" in target ? target.gameCopyId : null;
  return (
    <Dialog open>
      <DialogContent
        showCloseButton={false}
        className="max-h-[90vh] overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle>{title.title} zurückgenommen</DialogTitle>
          <DialogDescription>
            {checking ? "Kontrolle einreichen" : "Wie geht es weiter?"}
          </DialogDescription>
        </DialogHeader>
        {checking && gameCopyId ? (
          <>
            <PruefbogenPanel
              gameCopyId={gameCopyId}
              title={title.title}
              inventoryNumber={state?.hint.inventoryNumber}
              actions={{
                loadReports: async () => state?.hint.reports ?? [],
                confirm: (id, condition, fullyChecked) =>
                  confirmReturnedCopyAction(
                    eventId,
                    id,
                    condition,
                    fullyChecked,
                  ),
                report: (id, kind, note, fullyChecked) =>
                  reportReturnedCopyDefectAction(
                    eventId,
                    id,
                    kind,
                    note,
                    fullyChecked,
                  ),
              }}
              onDone={onChecked}
            />
            <Button variant="outline" onClick={onCancelCheck}>
              Zurück
            </Button>
          </>
        ) : (
          <>
            {state ? (
              <LoanHintDetails hint={state.hint} />
            ) : (
              !error && (
                <p className="text-muted-foreground text-sm">Lade Hinweise …</p>
              )
            )}
            {error && <p className="text-destructive text-sm">{error}</p>}
            <DialogFooter>
              {gameCopyId && (
                <Button
                  variant="outline"
                  disabled={pending || !state}
                  onClick={onCheck}
                >
                  Kontrolle einreichen
                </Button>
              )}
              {state?.reissuable && (
                <Button
                  variant="outline"
                  disabled={pending}
                  onClick={onReissue}
                >
                  Wieder ausgeben
                </Button>
              )}
              <Button disabled={pending} onClick={onClose}>
                Weiter
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
