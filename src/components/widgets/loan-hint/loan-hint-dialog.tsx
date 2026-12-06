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
import { loanHintsAction } from "@/lib/ludothek/loan-hint-actions";
import { hasLoanHint, type LoanHint } from "@/lib/ludothek/loan-hint-types";

type Pending = { hint: LoanHint; answer: (ok: boolean) => void };

/**
 * Rückfrage vor jeder Buchung, die eine Ausleihe ergibt (#1075): ohne Meldung
 * und App-Hinweis geht es sofort weiter, sonst hält „OK“/„Abbrechen“ an.
 */
export function useLoanHint() {
  const [pending, setPending] = useState<Pending | null>(null);

  function ask(hint: LoanHint): Promise<boolean> {
    if (!hasLoanHint(hint)) return Promise.resolve(true);
    return new Promise((resolve) =>
      setPending({
        hint,
        answer: (ok) => {
          setPending(null);
          resolve(ok);
        },
      }),
    );
  }

  /** Für `ActionDialog`/`useAction`: bucht nur ohne Hinweis oder nach „OK“. */
  async function afterHint<T>(gameCopyId: string, book: () => Promise<T>) {
    const result = await loanHintsAction([gameCopyId]);
    const hint = "value" in result ? result.value?.[0] : undefined;
    if (!hint) return { error: result.error ?? "Unbekannter Fehler." };
    return (await ask(hint)) ? book() : { cancelled: true as const };
  }

  return { ask, afterHint, dialog: { pending } };
}

/** Ohne `onOpenChange` und Schließen-Knopf: weder Escape noch Klick daneben
 * schließen die Meldung. */
export function LoanHintDialog({ pending }: { pending: Pending | null }) {
  if (!pending) return null;
  return (
    <Dialog open>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{pending.hint.title}</DialogTitle>
          <DialogDescription>Bitte vor der Buchung beachten.</DialogDescription>
        </DialogHeader>
        <LoanHintDetails hint={pending.hint} />
        <DialogFooter>
          <Button variant="outline" onClick={() => pending.answer(false)}>
            Abbrechen
          </Button>
          <Button onClick={() => pending.answer(true)}>OK</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
