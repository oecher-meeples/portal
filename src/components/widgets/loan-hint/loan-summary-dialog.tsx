"use client";

import { useRef, useState } from "react";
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

/**
 * Serien- und Massenbuchungen fragen nicht je Spiel (#1075): die ausgeliehenen
 * Exemplare werden gesammelt und danach in **einem** Infodialog gezeigt.
 */
export function useLoanSummary() {
  const booked = useRef(new Set<string>());
  const [count, setCount] = useState(0);
  const [hints, setHints] = useState<LoanHint[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  function add(...gameCopyIds: string[]) {
    for (const id of gameCopyIds) booked.current.add(id);
    setCount(booked.current.size);
  }

  async function show() {
    if (booked.current.size === 0) return;
    setError(null);
    const result = await loanHintsAction([...booked.current]);
    const value = "value" in result ? result.value : undefined;
    if (!value) {
      setError(result.error ?? "Unbekannter Fehler.");
      return;
    }
    booked.current.clear();
    setCount(0);
    setHints(value);
  }

  return {
    count,
    error,
    add,
    show,
    dialog: { hints, onClose: () => setHints(null) },
  };
}

const exemplare = (count: number) =>
  count === 1 ? "1 Exemplar" : `${count} Exemplare`;

export function LoanSummaryDialog({
  hints,
  onClose,
}: {
  hints: LoanHint[] | null;
  onClose: () => void;
}) {
  if (!hints) return null;
  const flagged = hints.filter(hasLoanHint);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{exemplare(hints.length)} ausgeliehen</DialogTitle>
          <DialogDescription>
            {flagged.length === 0
              ? "Keine offenen Meldungen und keine App-Hinweise."
              : `${exemplare(flagged.length)} mit Hinweisen, ${hints.length - flagged.length} ohne.`}
          </DialogDescription>
        </DialogHeader>
        <ul className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto">
          {flagged.map((hint, index) => (
            <li key={index} className="flex flex-col gap-1">
              <p className="font-semibold">
                {hint.title}
                {hint.inventoryNumber !== null &&
                  ` (Inv.-Nr. ${hint.inventoryNumber})`}
              </p>
              <LoanHintDetails hint={hint} />
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button onClick={onClose}>Schließen</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
