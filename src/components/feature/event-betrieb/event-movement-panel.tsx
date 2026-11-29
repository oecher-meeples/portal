import Link from "next/link";
import { ActionButton } from "@/components/ui/action-button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { moveDirectEventGamesToUnsortiertAction } from "@/lib/events/event-loan-actions";
import type { EventMovementData } from "@/lib/events/event-movement-target";
import { scannerModeHref } from "@/lib/ludothek/scanner-modes";

export function buildRelocateConfirm({
  movableCount,
  skippedOnLoan,
}: Pick<EventMovementData, "movableCount" | "skippedOnLoan">) {
  const warning =
    skippedOnLoan.length > 0
      ? `${skippedOnLoan.length} Spiele sind noch an Gäste verliehen und werden nicht umgelagert: ${skippedOnLoan.map((s) => s.title).join(", ")}.\n\n`
      : "";
  return `${warning}${movableCount} Spiele direkt in Unsortiert umlagern?`;
}

/**
 * „Spiele bewegen" (#718): Packen und Abbauen laufen über den Scanner-Modus
 * „Übergeben" mit vorbelegtem Ziel; der Button räumt alles auf, was direkt in
 * der Event-Einheit liegt. Auch ohne laufendes Event nutzbar.
 */
export function EventMovementPanel({
  movement,
}: {
  movement: EventMovementData | null;
}) {
  if (!movement) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Spiele bewegen</CardTitle>
      </CardHeader>
      <p className="text-muted-foreground text-sm">
        Event: {movement.eventTitle}
      </p>
      <div className="flex flex-wrap gap-2">
        <Link
          href={scannerModeHref("uebergeben", movement.eventUnitId)}
          className={buttonVariants({ variant: "outline" })}
        >
          Spiele zum Event bringen
        </Link>
        <Link
          href={scannerModeHref("uebergeben", movement.unsortiertUnitId)}
          className={buttonVariants({ variant: "outline" })}
        >
          Spiele ins Lager bringen
        </Link>
        <ActionButton
          variant="outline"
          disabled={movement.movableCount === 0}
          confirm={buildRelocateConfirm(movement)}
          action={moveDirectEventGamesToUnsortiertAction.bind(
            null,
            movement.eventId,
          )}
        >
          Alle Event-Spiele direkt in Unsortiert umlagern
        </ActionButton>
      </div>
    </Card>
  );
}
