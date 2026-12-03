import { HoldingOrigin } from "@prisma/client";
import { prisma, type DbClient } from "@/lib/utils/prisma";
import { closeAndOpen, ensureUnsortiertUnit } from "@/lib/ludothek/holdings";

export type DirectEventGamesPlan = {
  /** Offene Aufenthalte direkt in der Event-Einheit ohne offene Leihe. */
  movable: { holdingId: string; gameCopyId: string }[];
  /** Direkt liegende Exemplare mit offener Event-Leihe — bleiben liegen. */
  skippedOnLoan: { gameCopyId: string; title: string }[];
};

async function planDirectEventGamesMove(
  tx: DbClient,
  eventId: string,
): Promise<DirectEventGamesPlan & { eventUnitId: string | null }> {
  const unit = await tx.storageUnit.findUnique({
    where: { eventId },
    select: { id: true },
  });
  if (!unit) return { eventUnitId: null, movable: [], skippedOnLoan: [] };

  const holdings = await tx.gameHolding.findMany({
    where: { unitId: unit.id, endedAt: null },
    select: {
      id: true,
      gameCopyId: true,
      gameCopy: { select: { boardGame: { select: { title: true } } } },
    },
  });
  const onLoan = new Set(
    (
      await tx.eventLoan.findMany({
        where: {
          eventId,
          returnedAt: null,
          gameCopyId: { in: holdings.map((h) => h.gameCopyId) },
        },
        select: { gameCopyId: true },
      })
    ).map((loan) => loan.gameCopyId),
  );

  const plan: DirectEventGamesPlan = { movable: [], skippedOnLoan: [] };
  for (const holding of holdings) {
    if (onLoan.has(holding.gameCopyId)) {
      plan.skippedOnLoan.push({
        gameCopyId: holding.gameCopyId,
        title: holding.gameCopy.boardGame.title,
      });
    } else {
      plan.movable.push({
        holdingId: holding.id,
        gameCopyId: holding.gameCopyId,
      });
    }
  }
  return { eventUnitId: unit.id, ...plan };
}

/** Zahlen für den Bestätigungsdialog — dieselbe Auswahl wie die Umlagerung (#718). */
export async function previewDirectEventGamesMove(eventId: string) {
  const { movable, skippedOnLoan } = await planDirectEventGamesMove(
    prisma,
    eventId,
  );
  return { movableCount: movable.length, skippedOnLoan };
}

/**
 * Bucht alle Exemplare, die **direkt** in der Event-Einheit liegen, nach
 * „Unsortiert" (#718). Boxen/Regale samt Inhalt bleiben unberührt, Exemplare
 * mit offener `EventLoan` werden übersprungen und gemeldet. Das Aufräumen der
 * Event-Einheit ist eine bewusste Admin-Aktion (#757).
 */
export async function moveDirectEventGamesToUnsortiert({
  eventId,
  actorMeepleId,
}: {
  eventId: string;
  actorMeepleId: string;
}) {
  return prisma.$transaction(async (tx) => {
    const plan = await planDirectEventGamesMove(tx, eventId);
    if (plan.movable.length === 0) {
      return { moved: 0, skippedOnLoan: plan.skippedOnLoan };
    }

    const unsortiert = await ensureUnsortiertUnit(tx);
    for (const { holdingId, gameCopyId } of plan.movable) {
      const previous = await tx.gameHolding.findUniqueOrThrow({
        where: { id: holdingId },
      });
      await closeAndOpen(tx, {
        gameCopyId,
        previous,
        target: { unitId: unsortiert.id },
        origin: HoldingOrigin.RELOCATION,
        recordedByMeepleId: actorMeepleId,
        confirmedAt: new Date(),
      });
    }
    return { moved: plan.movable.length, skippedOnLoan: plan.skippedOnLoan };
  });
}
