"use client";

import { ActionButton } from "@/components/ui/action-button";
import { Card, CardTitle } from "@/components/ui/card";
import {
  LoanHintDialog,
  useLoanHint,
} from "@/components/widgets/loan-hint/loan-hint-dialog";
import { MeepleContact } from "@/components/widgets/contact/meeple-contact";
import {
  issuePrivateLoanAction,
  privateLoanHintAction,
  returnPrivateLoanAction,
} from "@/lib/events/event-loan-actions";
import type { OfferedPrivateLoan } from "@/lib/ludothek/private-event-loans";

/**
 * Private Exemplare (#122), die Meeple für das Event zur Ausleihe freigegeben
 * haben — Tab „Private Spiele“ des Event-Betriebs. Die Liste kommt
 * server-gerendert; die `ActionButton`s aktualisieren sie über
 * `router.refresh()` (Default von `useAction()`).
 */
export function PrivateLoansPanel({
  loans,
  running,
}: {
  loans: OfferedPrivateLoan[];
  /** Ausgeben/Zurücknehmen nur, wenn das gewählte Event läuft (#741). */
  running: boolean;
}) {
  const hint = useLoanHint();

  /** Ausgeben erst nach dem App-Hinweis (#1075). */
  async function issue(loanId: string) {
    const result = await privateLoanHintAction(loanId);
    const loaded = "value" in result ? result.value : undefined;
    if (!loaded) return { error: result.error };
    return (await hint.ask(loaded))
      ? issuePrivateLoanAction(loanId)
      : { cancelled: true as const };
  }

  if (loans.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Für dieses Event wurden keine privaten Spiele freigegeben.
      </p>
    );
  }

  return (
    <Card>
      <CardTitle>Private Exemplare für dieses Event</CardTitle>
      {!running && (
        <p className="text-muted-foreground text-sm">
          Verleih nur während des Events.
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {loans.map((loan) => (
          <li
            key={loan.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2.5 text-sm"
          >
            <span className="flex items-center gap-1.5">
              <span className="font-medium">{loan.boardGame.title}</span>
              <span className="text-muted-foreground flex items-center gap-1.5">
                — freigegeben von
                <MeepleContact
                  name={loan.owner.displayName}
                  profilePictureUrl={loan.owner.profilePictureUrl}
                  profilePictureVisibility={loan.owner.profilePictureVisibility}
                  meepleId={loan.owner.id}
                />
              </span>
            </span>
            {running && loan.status === "OFFERED" && (
              <ActionButton size="sm" action={() => issue(loan.id)}>
                Ausgeben
              </ActionButton>
            )}
            {running && loan.status === "LOANED" && (
              <ActionButton
                size="sm"
                variant="outline"
                action={returnPrivateLoanAction.bind(null, loan.id)}
              >
                Zurückgeben
              </ActionButton>
            )}
          </li>
        ))}
      </ul>
      <LoanHintDialog {...hint.dialog} />
    </Card>
  );
}
