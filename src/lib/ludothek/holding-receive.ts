import { HoldingOrigin, type GameHolding } from "@prisma/client";
import { prisma } from "@/lib/utils/prisma";
import type { HandoverMode } from "@/lib/ludothek/handover-mode";
import {
  borrowGame,
  handOverGame,
  requireOpenHolding,
  returnGame,
} from "@/lib/ludothek/holdings";
import {
  countLoanOnce,
  isLoanHolding,
  markLoanForCheck,
} from "@/lib/ludothek/holding-settlement";
import { HoldingConflictError } from "@/lib/ludothek/errors";
import {
  decideReceive,
  type ReceiveDecision,
} from "@/lib/ludothek/scanner-dispatch";

/**
 * Die empfangende Person überschreibt einen unbestätigten Eintrag mit ihrer
 * eigenen Wahl (#852) — derselbe Aufenthalt, bestätigt, ohne neue Buchung.
 */
async function overwriteUnconfirmed(holding: GameHolding, mode: HandoverMode) {
  return prisma.$transaction(async (tx) => {
    const current = await requireOpenHolding(tx, holding.gameCopyId);
    if (current.id !== holding.id || current.confirmedAt) {
      throw new HoldingConflictError(
        "Der Aufenthalt hat sich inzwischen geändert — bitte neu laden.",
      );
    }
    const origin =
      mode === "pass"
        ? HoldingOrigin.RETURN
        : isLoanHolding(current)
          ? current.origin
          : HoldingOrigin.HANDOVER;
    const confirmedAt = new Date();
    const updated = await tx.gameHolding.update({
      where: { id: current.id },
      data: { origin, confirmedAt },
    });
    if (mode === "loan") {
      await markLoanForCheck(tx, current.gameCopyId);
      await countLoanOnce(tx, { ...current, origin, confirmedAt });
    }
    return updated;
  });
}

/**
 * „Erhalten" (#852): das Exemplar soll danach bestätigt bei mir liegen — als
 * Ausleihe (`loan`) oder nur zur Weitergabe (`pass`). Deckt auch „Ausleihen,
 * obwohl das Spiel schon bei mir liegt" ab (zusätzliche Buchung).
 */
export async function receiveGame({
  gameCopyId,
  memberId,
  recordedByMeepleId,
  mode,
}: {
  gameCopyId: string;
  memberId: string;
  recordedByMeepleId: string;
  mode: HandoverMode;
}): Promise<{ decision: ReceiveDecision; holding: GameHolding }> {
  const copy = await prisma.gameCopy.findUnique({
    where: { id: gameCopyId },
    select: { id: true, status: true },
  });
  if (!copy) {
    throw new HoldingConflictError(`Exemplar ${gameCopyId} nicht gefunden.`);
  }
  const open = await prisma.gameHolding.findFirst({
    where: { gameCopyId, endedAt: null },
  });
  const decision = decideReceive(
    { ...copy, holding: open },
    { memberId },
    mode,
  );
  const base = { gameCopyId, recordedByMeepleId };

  switch (decision) {
    case "from-unit":
    case "already-mine":
      return { decision, holding: open! };
    case "confirm":
    case "override":
      return { decision, holding: await overwriteUnconfirmed(open!, mode) };
    case "borrow":
      return {
        decision,
        holding: await borrowGame({
          ...base,
          vereinsmitgliedId: memberId,
          isSelf: true,
        }),
      };
    case "handover":
    case "take-over-return":
      return {
        decision,
        holding: await handOverGame({
          ...base,
          toVereinsmitgliedId: memberId,
          isSelf: true,
        }),
      };
    case "take-back":
      return {
        decision,
        holding: await returnGame({
          ...base,
          toVereinsmitgliedId: memberId,
          isSelf: true,
        }),
      };
  }
}
