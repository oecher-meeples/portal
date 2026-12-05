"use client";

import { Button } from "@/components/ui/button";
import {
  EventIssueDialog,
  EventReturnDialog,
} from "@/components/widgets/event-loan/event-loan-dialogs";
import {
  EVENT_LOAN_BUTTON_LABELS,
  type EventLoanButtonState,
} from "@/lib/events/event-loan-button";

export function IssueButton({ state }: { state: EventLoanButtonState }) {
  return (
    <EventIssueDialog
      eventId={state.eventId}
      gameCopyId={state.gameCopyId}
      trigger={
        <Button variant="outline">{EVENT_LOAN_BUTTON_LABELS.issue}</Button>
      }
    />
  );
}

export function ReturnButton({ state }: { state: EventLoanButtonState }) {
  return (
    <EventReturnDialog
      eventId={state.eventId}
      gameCopyId={state.gameCopyId}
      trigger={
        <Button variant="outline">{EVENT_LOAN_BUTTON_LABELS.return}</Button>
      }
    />
  );
}
