"use client";

import { useEffect, useState, type ReactElement } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { EventLoanIssueDialogs } from "@/components/widgets/event-loan/event-loan-issue-dialogs";
import {
  EventLoanNoticeDialog,
  useEventLoanNotice,
} from "@/components/widgets/event-loan/event-loan-notice-dialog";
import { useEventLoanIssue } from "@/components/widgets/event-loan/use-event-loan-issue";
import { useEventLoanReturn } from "@/components/widgets/event-loan/use-event-loan-return";
import { EVENT_LOAN_BUTTON_LABELS } from "@/lib/events/event-loan-button";

type LoanDialogProps = {
  eventId: string;
  gameCopyId: string;
  /** Mit eigenem Auslöser — ohne läuft der Dialog gesteuert. */
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/** Herausgeben (#725) — dieselbe Server Action, dieselben Hinweise (#1037) und
 * derselbe Konfliktdialog wie im Verleih-Tab. */
export function EventIssueDialog({
  eventId,
  gameCopyId,
  onSettled,
  ...dialog
}: LoanDialogProps & {
  /** Der Dialog ist zu und kein Folgedialog (Konflikt) mehr offen. */
  onSettled?: () => void;
}) {
  const notice = useEventLoanNotice(eventId);
  const issue = useEventLoanIssue(eventId, {
    confirmTarget: (target) => notice.confirm(target, "issue"),
  });
  const done =
    dialog.open === false && issue.state.step === "idle" && !issue.pending;

  useEffect(() => {
    if (done) onSettled?.();
  }, [done, onSettled]);

  return (
    <>
      <ActionDialog
        {...dialog}
        title="Exemplar herausgeben"
        description="Das Exemplar wird an einen Gast herausgegeben."
        submitLabel={EVENT_LOAN_BUTTON_LABELS.issue}
        action={() => issue.issue({ gameCopyId })}
      >
        {/* Im Dialog verschachtelt, sonst schlösse ein Klick auf die Meldung ihn. */}
        <EventLoanNoticeDialog {...notice.dialog} />
      </ActionDialog>
      <EventLoanIssueDialogs issue={issue} />
    </>
  );
}

export function EventReturnDialog({
  eventId,
  gameCopyId,
  ...dialog
}: LoanDialogProps) {
  const notice = useEventLoanNotice(eventId);
  const giveBack = useEventLoanReturn(eventId, {
    confirmTarget: (target) => notice.confirm(target, "return"),
  });
  return (
    <ActionDialog
      {...dialog}
      title="Exemplar zurücknehmen"
      description="Das Exemplar kommt von einem Gast zurück."
      submitLabel={EVENT_LOAN_BUTTON_LABELS.return}
      action={() => giveBack.giveBack({ gameCopyId })}
    >
      <EventLoanNoticeDialog {...notice.dialog} />
    </ActionDialog>
  );
}

/** Für ⋮-Menü und Quick-Actions (#1045): sofort offen, `onClose` erst, wenn
 * auch ein nachgelagerter Konfliktdialog erledigt ist. */
export function ControlledEventLoanDialog({
  direction,
  onClose,
  ...target
}: {
  direction: "issue" | "return";
  eventId: string;
  gameCopyId: string;
  onClose: () => void;
}) {
  const [open, setOpen] = useState(true);
  return direction === "issue" ? (
    <EventIssueDialog
      {...target}
      open={open}
      onOpenChange={setOpen}
      onSettled={onClose}
    />
  ) : (
    <EventReturnDialog
      {...target}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) onClose();
      }}
    />
  );
}
