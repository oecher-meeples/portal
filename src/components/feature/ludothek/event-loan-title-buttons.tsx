"use client";

import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { EventLoanIssueDialogs } from "@/components/widgets/event-loan/event-loan-issue-dialogs";
import { useEventLoanIssue } from "@/components/widgets/event-loan/use-event-loan-issue";
import { useEventLoanReturn } from "@/components/widgets/event-loan/use-event-loan-return";
import {
  EVENT_LOAN_BUTTON_LABELS,
  type EventLoanButtonState,
} from "@/lib/events/event-loan-button";

/** Herausgeben (#725) — dieselbe Server Action und derselbe Konfliktdialog wie im Verleih-Tab. */
export function IssueButton({ state }: { state: EventLoanButtonState }) {
  const issue = useEventLoanIssue(state.eventId);
  return (
    <>
      <ActionDialog
        trigger={
          <Button variant="outline">{EVENT_LOAN_BUTTON_LABELS.issue}</Button>
        }
        title="Exemplar herausgeben"
        description="Das Exemplar wird an einen Gast herausgegeben."
        submitLabel={EVENT_LOAN_BUTTON_LABELS.issue}
        action={() => issue.issue({ gameCopyId: state.gameCopyId })}
      />
      <EventLoanIssueDialogs issue={issue} />
    </>
  );
}

export function ReturnButton({ state }: { state: EventLoanButtonState }) {
  const giveBack = useEventLoanReturn(state.eventId);
  return (
    <ActionDialog
      trigger={
        <Button variant="outline">{EVENT_LOAN_BUTTON_LABELS.return}</Button>
      }
      title="Exemplar zurücknehmen"
      description="Das Exemplar kommt von einem Gast zurück."
      submitLabel={EVENT_LOAN_BUTTON_LABELS.return}
      action={() => giveBack.giveBack({ gameCopyId: state.gameCopyId })}
    />
  );
}
