"use server";

import { unstable_rethrow } from "next/navigation";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import {
  requireEventLoanAccess,
  revalidateEventLoanViews,
} from "@/lib/events/event-loan-access";
import {
  UserFacingError,
  actionErrorMessage,
  toResult,
} from "@/lib/utils/action-result";
import {
  EventLoanConflictError,
  issueEventLoan,
  returnAllEventLoans,
  returnEventLoan,
  type EventLoanConflictResolution,
  type EventLoanTarget,
} from "@/lib/events/event-loans";
import {
  findIssueCandidates,
  findOpenLoansForTitle,
  resolveEventLoanCode,
} from "@/lib/events/event-loans-lookup";
import { loadLoanHint, loadTitleHint } from "@/lib/ludothek/loan-hints";
import {
  issuePrivateLoan,
  returnPrivateLoan,
} from "@/lib/ludothek/private-event-loans";
import {
  moveDirectEventGamesToUnsortiert,
  previewDirectEventGamesMove,
} from "@/lib/events/event-unit-relocation";

const EVENT_GAMES = "event:games";

/** `event:games` dauerhaft oder über eine Helferrolle für die Eventdauer (#739). */
function requireEventGames(eventId?: string) {
  return requireActionPermission(EVENT_GAMES, { eventRole: { eventId } });
}

async function titleOf(boardGameId: string) {
  return prisma.boardGame.findUniqueOrThrow({
    where: { id: boardGameId },
    select: { id: true, title: true, imageUrl: true },
  });
}

export type EventLoanActionResult =
  | {
      success: true;
      title: { id: string; title: string; imageUrl: string | null };
    }
  | {
      conflict: { loanId: string; issuedAt: Date; issuedByName: string };
      boardGameId: string;
    }
  | { error: string };

/** Herausgeben (#721) — ein Konflikt kommt als strukturiertes Ergebnis zurück, nicht als Fehlertext. */
export async function issueEventLoanAction(
  eventId: string,
  target: EventLoanTarget,
  onConflict?: EventLoanConflictResolution,
): Promise<EventLoanActionResult> {
  const actor = await requireEventLoanAccess(eventId);
  try {
    const loan = await issueEventLoan({
      eventId,
      target,
      actorMeepleId: actor.meeple.id,
      onConflict,
    });
    revalidateEventLoanViews();
    return { success: true, title: await titleOf(loan.boardGameId) };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof EventLoanConflictError) {
      const copy =
        "gameCopyId" in target
          ? await prisma.gameCopy.findUnique({
              where: { id: target.gameCopyId },
              select: { boardGameId: true },
            })
          : await prisma.privateGameCollectionEntry.findUnique({
              where: { id: target.privateEntryId },
              select: { boardGameId: true },
            });
      return { conflict: error.open, boardGameId: copy?.boardGameId ?? "" };
    }
    return { error: actionErrorMessage(error) };
  }
}

export async function returnEventLoanAction(
  eventId: string,
  target: EventLoanTarget,
): Promise<EventLoanActionResult> {
  const actor = await requireEventLoanAccess(eventId);
  try {
    const loan = await returnEventLoan({
      eventId,
      target,
      actorMeepleId: actor.meeple.id,
    });
    // Ohne Neuladen: erst nach dem Rückgabe-Dialog (`finishEventReturnAction`).
    return { success: true, title: await titleOf(loan.boardGameId) };
  } catch (error) {
    return { error: actionErrorMessage(error) };
  }
}

export async function resolveEventLoanCodeAction(raw: string) {
  await requireEventLoanAccess();
  return toResult(() => resolveEventLoanCode(raw));
}

export async function eventLoanNoticeAction(
  eventId: string,
  target: EventLoanTarget,
) {
  await requireEventLoanAccess(eventId);
  return toResult(() => loadLoanHint(target));
}

/** App-Hinweis vor dem Ausgeben eines freigegebenen privaten Spiels (#1075). */
export async function privateLoanHintAction(loanId: string) {
  await requireEventLoanAccess();
  return toResult(async () => {
    const loan = await prisma.privateEventLoan.findUniqueOrThrow({
      where: { id: loanId },
      select: { boardGame: { select: { title: true, traits: true } } },
    });
    return loadTitleHint(loan.boardGame);
  });
}

export async function findIssueCandidatesAction(
  eventId: string,
  boardGameId: string,
  privateOnly = false,
) {
  await requireEventLoanAccess(eventId);
  return toResult(() =>
    findIssueCandidates(eventId, boardGameId, { privateOnly }),
  );
}

export async function findOpenLoansForTitleAction(
  eventId: string,
  boardGameId: string,
) {
  await requireEventLoanAccess(eventId);
  return toResult(() => findOpenLoansForTitle(eventId, boardGameId));
}

/** Vorschau für den Bestätigungsdialog „Alle Event-Spiele nach Unsortiert" (#718). */
export async function previewMoveDirectEventGames(eventId: string) {
  await requireEventGames(eventId);
  return toResult(() => previewDirectEventGamesMove(eventId));
}

export async function moveDirectEventGamesToUnsortiertAction(eventId: string) {
  const actor = await requireEventGames(eventId);
  return toResult(
    () =>
      moveDirectEventGamesToUnsortiert({
        eventId,
        actorMeepleId: actor.meeple.id,
      }),
    revalidateEventLoanViews,
  );
}

/** Freigegebenes privates Exemplar an einen Gast ausgeben (#122) — event-weit statt schichtgebunden. */
export async function issuePrivateLoanAction(loanId: string) {
  const actor = await requireEventLoanAccess();
  return toResult(async () => {
    const outcome = await issuePrivateLoan(loanId, actor.meeple.id);
    if ("error" in outcome) throw new UserFacingError(outcome.error);
  }, revalidateEventLoanViews);
}

export async function returnPrivateLoanAction(loanId: string) {
  await requireEventLoanAccess();
  return toResult(async () => {
    const outcome = await returnPrivateLoan(loanId);
    if ("error" in outcome) throw new UserFacingError(outcome.error);
  }, revalidateEventLoanViews);
}

/** „Alles zurücknehmen“ im Info-Tab: schließt alle offenen Leihen des Events. */
export async function returnAllEventLoansAction(eventId: string) {
  const actor = await requireEventLoanAccess(eventId);
  return toResult(
    () => returnAllEventLoans({ eventId, actorMeepleId: actor.meeple.id }),
    revalidateEventLoanViews,
  );
}
