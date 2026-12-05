"use client";

import Link from "next/link";
import { ArrowLeftRight, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAction } from "@/components/ui/use-action";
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
 * Menü „Spiele bewegen" (#718, #1037): Packen und Abbauen laufen über den
 * Scanner-Modus „Übergeben" mit vorbelegtem Ziel; der dritte Eintrag räumt
 * alles auf, was direkt in der Event-Einheit liegt. Auch ohne laufendes Event
 * nutzbar.
 */
export function EventMovementMenu({
  movement,
}: {
  movement: EventMovementData | null;
}) {
  const { run, pending, error } = useAction();
  if (!movement) return null;

  async function relocate(data: EventMovementData) {
    if (!window.confirm(buildRelocateConfirm(data))) return;
    await run(() => moveDirectEventGamesToUnsortiertAction(data.eventId));
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="outline" disabled={pending}>
              <ArrowLeftRight className="size-4" />
              Spiele bewegen
              <ChevronDown className="size-4" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-auto">
          <DropdownMenuItem
            render={
              <Link
                href={scannerModeHref("uebergeben", movement.eventUnitId)}
              />
            }
          >
            Spiele zum Event bringen
          </DropdownMenuItem>
          <DropdownMenuItem
            render={
              <Link
                href={scannerModeHref("uebergeben", movement.unsortiertUnitId)}
              />
            }
          >
            Spiele ins Lager bringen
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={movement.movableCount === 0}
            onClick={() => void relocate(movement)}
          >
            Alle Event-Spiele direkt in Unsortiert umlagern
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}
