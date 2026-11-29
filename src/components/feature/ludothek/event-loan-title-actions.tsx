import { HandCoins, Undo2 } from "lucide-react";
import {
  IssueButton,
  ReturnButton,
} from "@/components/feature/ludothek/event-loan-title-buttons";
import type { GameTitleAction } from "@/components/feature/ludothek/game-title-actions";
import {
  EVENT_LOAN_BUTTON_LABELS,
  type EventLoanButtonState,
} from "@/lib/events/event-loan-button";

/** Titel-Aktion „Herausgeben"/„Zurücknehmen" der Detailseite (#725) — `null`, wenn die Regel keine Buttons zulässt. */
export function eventLoanTitleAction(
  state: EventLoanButtonState | null,
): GameTitleAction | null {
  if (!state) return null;
  return state.open
    ? {
        key: "event-loan-return",
        label: EVENT_LOAN_BUTTON_LABELS.return,
        icon: <Undo2 />,
        node: <ReturnButton state={state} />,
      }
    : {
        key: "event-loan-issue",
        label: EVENT_LOAN_BUTTON_LABELS.issue,
        icon: <HandCoins />,
        node: <IssueButton state={state} />,
      };
}
