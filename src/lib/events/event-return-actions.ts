"use server";

import { prisma } from "@/lib/utils/prisma";
import { UserFacingError, toResult } from "@/lib/utils/action-result";
import {
  requireEventLoanAccess,
  revalidateEventLoanViews,
} from "@/lib/events/event-loan-access";
import type { EventLoanTarget } from "@/lib/events/event-loan-open";
import { loadLoanHint } from "@/lib/ludothek/loan-hints";
import {
  confirmGameCopyCheck,
  reportGameCopyDefect,
} from "@/lib/ludothek/game-copy-checks";
import type { GameIssueKind } from "@/lib/ludothek/game-issue";

/**
 * Alles rund um den Dialog nach einer Event-Rückgabe (#1079). Die Rückgabe
 * selbst lädt die Seite nicht neu — sonst verschwände mit dem Zurücknehmen-
 * Knopf auch der Dialog. Das holt `finishEventReturnAction` beim Schließen nach.
 */
export async function eventReturnStateAction(
  eventId: string,
  target: EventLoanTarget,
) {
  await requireEventLoanAccess(eventId);
  return toResult(async () => {
    const copy =
      "gameCopyId" in target
        ? await prisma.gameCopy.findUnique({
            where: { id: target.gameCopyId },
            select: { status: true },
          })
        : null;
    return {
      hint: await loadLoanHint(target),
      /** Ein Exemplar in Wartung lässt sich nicht wieder ausgeben. */
      reissuable: !("gameCopyId" in target) || copy?.status === "ACTIVE",
    };
  });
}

export async function finishEventReturnAction(eventId: string) {
  await requireEventLoanAccess(eventId);
  revalidateEventLoanViews();
}

/**
 * Wer die Rückgabe buchen darf, darf das zurückgenommene Exemplar auch
 * kontrollieren, ohne `ludothek:borrow` — nur dieses, nach einer Rückgabe in
 * diesem Event.
 */
async function requireReturnedCopy(eventId: string, gameCopyId: string) {
  const actor = await requireEventLoanAccess(eventId);
  const returned = await prisma.eventLoan.findFirst({
    where: { eventId, gameCopyId, returnedAt: { not: null } },
    select: { id: true },
  });
  if (!returned) {
    throw new UserFacingError(
      "Dieses Exemplar wurde bei diesem Event nicht zurückgenommen.",
    );
  }
  return actor.meeple.id;
}

export async function confirmReturnedCopyAction(
  eventId: string,
  gameCopyId: string,
  condition: string,
  fullyChecked: boolean,
) {
  const meepleId = await requireReturnedCopy(eventId, gameCopyId);
  return confirmGameCopyCheck(gameCopyId, meepleId, condition, fullyChecked);
}

export async function reportReturnedCopyDefectAction(
  eventId: string,
  gameCopyId: string,
  kind: GameIssueKind,
  note: string,
  fullyChecked: boolean,
) {
  const meepleId = await requireReturnedCopy(eventId, gameCopyId);
  return reportGameCopyDefect(gameCopyId, meepleId, kind, note, fullyChecked);
}
