"use client";

import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { EventLoanIssueDialogs } from "@/components/widgets/event-loan/event-loan-issue-dialogs";
import {
  EventLoanNoticeDialog,
  useEventLoanNotice,
} from "@/components/widgets/event-loan/event-loan-notice-dialog";
import { useEventLoanIssue } from "@/components/widgets/event-loan/use-event-loan-issue";
import { useEventLoanReturn } from "@/components/widgets/event-loan/use-event-loan-return";
import {
  EVENT_LOAN_BUTTON_LABELS,
  type EventLoanButtonState,
} from "@/lib/events/event-loan-button";

/** Herausgeben (#725) — dieselbe Server Action, dieselben Hinweise (#1037) und
 * derselbe Konfliktdialog wie im Verleih-Tab. */
export function IssueButton({ state }: { state: EventLoanButtonState }) {
  const notice = useEventLoanNotice(state.eventId);
  const issue = useEventLoanIssue(state.eventId, {
    confirmTarget: (target) => notice.confirm(target, "issue"),
  });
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
      >
        {/* Im Dialog verschachtelt, sonst schlösse ein Klick auf die Meldung ihn. */}
        <EventLoanNoticeDialog {...notice.dialog} />
      </ActionDialog>
      <EventLoanIssueDialogs issue={issue} />
    </>
  );
}

export function ReturnButton({ state }: { state: EventLoanButtonState }) {
  const notice = useEventLoanNotice(state.eventId);
  const giveBack = useEventLoanReturn(state.eventId, {
    confirmTarget: (target) => notice.confirm(target, "return"),
  });
  return (
    <ActionDialog
      trigger={
        <Button variant="outline">{EVENT_LOAN_BUTTON_LABELS.return}</Button>
      }
      title="Exemplar zurücknehmen"
      description="Das Exemplar kommt von einem Gast zurück."
      submitLabel={EVENT_LOAN_BUTTON_LABELS.return}
      action={() => giveBack.giveBack({ gameCopyId: state.gameCopyId })}
    >
      <EventLoanNoticeDialog {...notice.dialog} />
    </ActionDialog>
  );
}
