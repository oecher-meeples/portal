"use client";

import { ActionButton } from "@/components/ui/action-button";
import { Card, CardTitle } from "@/components/ui/card";
import { MeepleAvatar } from "@/components/entities/meeple-avatar";
import { MeepleContactDialog } from "@/components/widgets/contact/meeple-contact-dialog";
import {
  issuePrivateLoanAction,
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
                <MeepleAvatar
                  name={loan.owner.displayName}
                  profilePictureUrl={loan.owner.profilePictureUrl}
                  profilePictureVisibility={loan.owner.profilePictureVisibility}
                  viewer={{ kind: "meeple" }}
                  size="md"
                />
                <MeepleContactDialog
                  name={loan.owner.displayName}
                  meepleId={loan.owner.id}
                />
              </span>
            </span>
            {running && loan.status === "OFFERED" && (
              <ActionButton
                size="sm"
                action={issuePrivateLoanAction.bind(null, loan.id)}
              >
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
    </Card>
  );
}
