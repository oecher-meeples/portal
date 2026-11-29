"use client";

import { EventLoanCandidatePicker } from "@/components/widgets/event-loan/event-loan-candidate-picker";
import { EventLoanConflictDialog } from "@/components/widgets/event-loan/event-loan-conflict-dialog";
import type { useEventLoanIssue } from "@/components/widgets/event-loan/use-event-loan-issue";

/** Konfliktdialog + Exemplar-Auswahl zu einem `useEventLoanIssue` — gleiche Verdrahtung in Verleih-Tab und Detailseite. */
export function EventLoanIssueDialogs({
  issue,
}: {
  issue: ReturnType<typeof useEventLoanIssue>;
}) {
  const { state, pending, error } = issue;
  return (
    <>
      <EventLoanConflictDialog
        conflict={state.step === "conflict" ? state.conflict : null}
        pending={pending}
        error={error}
        onChoose={(choice) => void issue.resolveConflict(choice)}
        onCancel={issue.cancel}
      />
      <EventLoanCandidatePicker
        candidates={state.step === "pick" ? state.candidates : null}
        privateOnly={state.step === "pick" && state.privateOnly}
        pending={pending}
        error={error}
        onPick={(candidate) => void issue.pick(candidate)}
        onCancel={issue.cancel}
      />
    </>
  );
}
