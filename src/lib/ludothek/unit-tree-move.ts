/**
 * „Alle Spiele umlagern“ (#1031): sammelt die Spiele einer Einheit samt aller
 * Unterebenen ein und bucht nur sie um — Regale und Boxen bleiben stehen.
 */
import { GameInventoryStatus, HoldingOrigin } from "@prisma/client";
import { prisma, type DbClient } from "@/lib/utils/prisma";
import { closeAndOpen } from "@/lib/ludothek/holdings";
import { collectUnitTree } from "@/lib/ludothek/event-unit-lifecycle";
import { UPCOMING_EVENT_WHERE } from "@/lib/events/upcoming";

export type SkippedGame = {
  gameCopyId: string;
  title: string;
  inventoryNumber: number | null;
  reason: string;
};

/** Teilt die Spiele im Baum unter `sourceUnitId` (inklusive) in umlagerbare
 * und übersprungene. */
export async function planUnitTreeMove(tx: DbClient, sourceUnitId: string) {
  const unitIds = await collectUnitTree(tx, sourceUnitId);
  const holdings = await tx.gameHolding.findMany({
    where: { unitId: { in: unitIds }, endedAt: null },
    include: {
      gameCopy: {
        select: {
          status: true,
          inventoryNumber: true,
          boardGame: { select: { title: true } },
          disputes: { where: { resolvedAt: null }, select: { id: true } },
          eventLoans: { where: { returnedAt: null }, select: { id: true } },
        },
      },
    },
  });

  const movable: Omit<(typeof holdings)[number], "gameCopy">[] = [];
  const skipped: SkippedGame[] = [];
  for (const { gameCopy: copy, ...holding } of holdings) {
    const reason =
      copy.status === GameInventoryStatus.DEINVENTARISED
        ? "deinventarisiert"
        : copy.disputes.length > 0
          ? "ungeklärt"
          : copy.eventLoans.length > 0
            ? "beim Event verliehen"
            : null;
    if (reason) {
      skipped.push({
        gameCopyId: holding.gameCopyId,
        title: copy.boardGame.title,
        inventoryNumber: copy.inventoryNumber,
        reason,
      });
    } else {
      movable.push(holding);
    }
  }
  return { unitIds, movable, skipped };
}

/** Bucht alle umlagerbaren Spiele des Baums in einer Transaktion ins Ziel. */
export async function moveUnitTreeGames({
  sourceUnitId,
  targetUnitId,
  actorMeepleId,
}: {
  sourceUnitId: string;
  targetUnitId: string;
  actorMeepleId: string;
}) {
  return prisma.$transaction(
    async (tx) => {
      const { movable, skipped } = await planUnitTreeMove(tx, sourceUnitId);
      for (const previous of movable) {
        await closeAndOpen(tx, {
          gameCopyId: previous.gameCopyId,
          previous,
          target: { unitId: targetUnitId },
          origin: HoldingOrigin.RELOCATION,
          recordedByMeepleId: actorMeepleId,
          confirmedAt: new Date(),
        });
      }
      return { moved: movable.length, skipped };
    },
    // Ein ganzer Keller braucht mehr als die 5 s Standard-Timeout.
    { timeout: 120_000 },
  );
}

/** Einheiten laufender und kommender Events als zusätzliche Ziele. */
export async function loadEventMoveTargets() {
  const units = await prisma.storageUnit.findMany({
    where: { retiredAt: null, event: { OR: [...UPCOMING_EVENT_WHERE.OR] } },
    orderBy: { event: { startsAt: "asc" } },
    select: { id: true, label: true },
  });
  return units.map((unit) => ({ id: unit.id, label: `Event: ${unit.label}` }));
}
