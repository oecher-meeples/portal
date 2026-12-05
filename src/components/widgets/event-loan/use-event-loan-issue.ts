"use client";

import { useState } from "react";
import { useAction } from "@/components/ui/use-action";
import {
  findIssueCandidatesAction,
  issueEventLoanAction,
  type EventLoanActionResult,
} from "@/lib/events/event-loan-actions";
import type { EventLoanTarget } from "@/lib/events/event-loan-open";
import type { EventLoanConflictResolution } from "@/lib/events/event-loans";
import type { IssueCandidate } from "@/lib/events/event-loans-lookup";

export type IssuedTitle = {
  id: string;
  title: string;
  imageUrl: string | null;
};

export type EventLoanConflict = {
  target: EventLoanTarget;
  boardGameId: string;
  issuedAt: Date;
  issuedByName: string;
};

export type EventLoanIssueStep =
  | { step: "idle" }
  | { step: "conflict"; conflict: EventLoanConflict }
  | { step: "pick"; candidates: IssueCandidate[]; privateOnly: boolean };

export type ConflictChoice = EventLoanConflictResolution | "private";

const NO_CANDIDATE = "Kein freies Exemplar dieses Titels.";

/**
 * Gemeinsamer Herausgeben-Ablauf von Verleih-Tab und Spieledetailseite (#721,
 * #725): Direktausgabe, Konfliktdialog (vier Optionen) und Exemplar-Auswahl
 * bei Titel-Scan. Hält nur UI-Zustand, alle Regeln liegen in
 * `lib/events/event-loans.ts`.
 */
export function useEventLoanIssue(
  eventId: string,
  options?: {
    onIssued?: (title: IssuedTitle) => void;
    /** Rückfrage vor der Buchung (#1037) — `false` bricht ohne Buchung ab. */
    confirmTarget?: (target: EventLoanTarget) => Promise<boolean>;
  },
) {
  const [state, setState] = useState<EventLoanIssueStep>({ step: "idle" });
  const { run, pending, error, setError } = useAction();

  const cancel = () => {
    setState({ step: "idle" });
    setError(null);
  };

  async function issue(
    target: EventLoanTarget,
    onConflict?: EventLoanConflictResolution,
  ) {
    let failure: string | undefined;
    const ok = await run(async () => {
      // Nach einem Konflikt wurde dieses Exemplar schon bestätigt.
      if (!onConflict && options?.confirmTarget) {
        if (!(await options.confirmTarget(target))) {
          setState({ step: "idle" });
          return;
        }
      }
      const result: EventLoanActionResult = await issueEventLoanAction(
        eventId,
        target,
        onConflict,
      );
      if ("error" in result) {
        failure = result.error;
        return { error: result.error };
      }
      if ("conflict" in result) {
        setState({
          step: "conflict",
          conflict: {
            target,
            boardGameId: result.boardGameId,
            issuedAt: result.conflict.issuedAt,
            issuedByName: result.conflict.issuedByName,
          },
        });
        return;
      }
      setState({ step: "idle" });
      options?.onIssued?.(result.title);
    });
    return ok ? { success: true as const } : { error: failure ?? "Fehler." };
  }

  /** Titel-Scan: Auswahl aus freien Vereins- und freigegebenen privaten Exemplaren. */
  async function startTitle(boardGameId: string, privateOnly = false) {
    return run(async () => {
      const result = await findIssueCandidatesAction(
        eventId,
        boardGameId,
        privateOnly,
      );
      const candidates = "value" in result ? result.value : undefined;
      if (!candidates) return { error: result.error ?? "Unbekannter Fehler." };
      if (candidates.length === 0) return { error: NO_CANDIDATE };
      setState({ step: "pick", candidates, privateOnly });
    });
  }

  function pick(candidate: IssueCandidate) {
    // Die Auswahl schließt vor der Rückfrage, sonst lägen zwei Dialoge übereinander.
    if (options?.confirmTarget) setState({ step: "idle" });
    return issue(
      candidate.kind === "club"
        ? { gameCopyId: candidate.gameCopyId }
        : { privateEntryId: candidate.privateEntryId },
    );
  }

  async function resolveConflict(choice: ConflictChoice) {
    if (state.step !== "conflict") return;
    const { conflict } = state;
    if (choice === "private") {
      await startTitle(conflict.boardGameId, true);
      return;
    }
    await issue(conflict.target, choice);
  }

  return {
    state,
    pending,
    error,
    issue,
    startTitle,
    pick,
    resolveConflict,
    cancel,
  };
}
