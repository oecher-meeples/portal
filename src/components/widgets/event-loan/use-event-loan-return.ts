"use client";

import { useState } from "react";
import { useAction } from "@/components/ui/use-action";
import {
  findOpenLoansForTitleAction,
  returnEventLoanAction,
} from "@/lib/events/event-loan-actions";
import type { EventLoanTarget } from "@/lib/events/event-loan-open";
import type { IssueCandidate } from "@/lib/events/event-loans-lookup";
import type { IssuedTitle } from "@/components/widgets/event-loan/use-event-loan-issue";

const NOT_ON_LOAN = "Exemplar ist nicht verliehen.";

/**
 * Zurücknehmen (#721, #725): direkt per Exemplar oder per Titel-Scan über die
 * Auswahl der **offenen** Leihen dieses Titels (gleiche Form wie die
 * Ausgabe-Kandidaten, damit derselbe Picker dient).
 */
export function useEventLoanReturn(
  eventId: string,
  options?: {
    onReturned?: (title: IssuedTitle) => void;
    /** Rückfrage vor der Buchung (#1037) — `false` bricht ohne Buchung ab. */
    confirmTarget?: (target: EventLoanTarget) => Promise<boolean>;
  },
) {
  const [openLoans, setOpenLoans] = useState<IssueCandidate[] | null>(null);
  const { run, pending, error, setError } = useAction();

  const cancel = () => {
    setOpenLoans(null);
    setError(null);
  };

  async function giveBack(target: EventLoanTarget) {
    let failure: string | undefined;
    const ok = await run(async () => {
      if (options?.confirmTarget && !(await options.confirmTarget(target))) {
        return;
      }
      const result = await returnEventLoanAction(eventId, target);
      if ("error" in result) {
        failure = result.error;
        return { error: result.error };
      }
      if (!("title" in result)) {
        failure = NOT_ON_LOAN;
        return { error: NOT_ON_LOAN };
      }
      setOpenLoans(null);
      options?.onReturned?.(result.title);
    });
    return ok ? { success: true as const } : { error: failure ?? "Fehler." };
  }

  function startTitle(boardGameId: string) {
    return run(async () => {
      const result = await findOpenLoansForTitleAction(eventId, boardGameId);
      const loans = "value" in result ? result.value : undefined;
      if (!loans) return { error: result.error ?? "Unbekannter Fehler." };
      const candidates = loans.flatMap((loan) =>
        loan.target ? [loan.target] : [],
      );
      if (candidates.length === 0) return { error: NOT_ON_LOAN };
      setOpenLoans(candidates);
    });
  }

  function pick(candidate: IssueCandidate) {
    if (options?.confirmTarget) setOpenLoans(null);
    return giveBack(
      candidate.kind === "club"
        ? { gameCopyId: candidate.gameCopyId }
        : { privateEntryId: candidate.privateEntryId },
    );
  }

  return { openLoans, pending, error, giveBack, startTitle, pick, cancel };
}
