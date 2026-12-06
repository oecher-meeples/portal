/**
 * Sammelbuchung vieler Exemplare, die in Einheiten liegen (#1042). Ausgelassen
 * wird nur, was fachlich nicht geht; Wartung und Event-Einheiten hindern nicht.
 */
import { GameInventoryStatus, HoldingOrigin } from "@prisma/client";
import { prisma, type DbClient } from "@/lib/utils/prisma";
import { closeAndOpen } from "@/lib/ludothek/holdings";
import { confirmationFor } from "@/lib/ludothek/holding-settlement";
import { HoldingConflictError } from "@/lib/ludothek/errors";
import type { HandoverMode } from "@/lib/ludothek/handover-mode";
import type { SkippedGame } from "@/lib/ludothek/unit-tree-move";

export type BulkBooking =
  | { kind: "relocate"; targetUnitId: string }
  | { kind: "borrow" }
  | { kind: "hand-out"; memberId: string; mode: HandoverMode };

export type BulkKind = BulkBooking["kind"];

/** Teilt die Exemplare in buchbare Aufenthalte und ausgelassene Spiele. */
export async function planBulkBooking(
  tx: DbClient,
  gameCopyIds: string[],
  kind: BulkKind,
  targetUnitId?: string,
) {
  const copies = await tx.gameCopy.findMany({
    where: { id: { in: gameCopyIds } },
    include: {
      boardGame: { select: { title: true } },
      holdings: { where: { endedAt: null } },
      disputes: { where: { resolvedAt: null }, select: { id: true } },
      eventLoans: { where: { returnedAt: null }, select: { id: true } },
    },
  });

  const movable: (typeof copies)[number]["holdings"] = [];
  const skipped: SkippedGame[] = [];
  for (const copy of copies) {
    const holding = copy.holdings[0];
    const reason = !holding?.unitId
      ? "liegt nicht mehr in einer Einheit"
      : copy.disputes.length > 0
        ? "ungeklärt"
        : copy.eventLoans.length > 0
          ? "beim Event verliehen"
          : kind !== "relocate" &&
              copy.status === GameInventoryStatus.DEINVENTARISED
            ? "deinventarisiert"
            : kind === "relocate" && holding.unitId === targetUnitId
              ? "liegt schon dort"
              : null;
    if (reason) {
      skipped.push({
        gameCopyId: copy.id,
        title: copy.boardGame.title,
        inventoryNumber: copy.inventoryNumber,
        reason,
      });
    } else {
      movable.push(holding);
    }
  }
  return { movable, skipped };
}

async function requireTargetUnit(tx: DbClient, unitId: string) {
  const unit = await tx.storageUnit.findUnique({ where: { id: unitId } });
  if (!unit || unit.retiredAt) {
    throw new HoldingConflictError(
      "Zieleinheit nicht gefunden oder stillgelegt.",
    );
  }
}

async function requireReceivingMember(tx: DbClient, memberId: string) {
  const member = await tx.member.findUnique({
    where: { id: memberId },
    select: { membershipEndsAt: true },
  });
  const ended =
    member?.membershipEndsAt && member.membershipEndsAt <= new Date();
  if (!member || ended) {
    throw new HoldingConflictError(
      "Dieses Vereinsmitglied kann keine Spiele annehmen.",
    );
  }
}

/** Wohin und als was gebucht wird. */
async function bookingTarget(
  tx: DbClient,
  booking: BulkBooking,
  actor: { meepleId: string; memberId: string | null },
) {
  if (booking.kind === "relocate") {
    await requireTargetUnit(tx, booking.targetUnitId);
    return {
      target: { unitId: booking.targetUnitId },
      origin: HoldingOrigin.RELOCATION,
      confirmedAt: new Date(),
    };
  }
  if (booking.kind === "borrow") {
    if (!actor.memberId) {
      throw new HoldingConflictError(
        "Dieses Konto ist mit keinem Vereinsmitglied verknüpft.",
      );
    }
    return {
      target: { vereinsmitgliedId: actor.memberId },
      origin: HoldingOrigin.LOAN,
      confirmedAt: new Date(),
    };
  }
  await requireReceivingMember(tx, booking.memberId);
  return {
    target: { vereinsmitgliedId: booking.memberId },
    // „Zur Weitergabe“ ist eine Rückgabe an die Person, keine Ausleihe (#852).
    origin: booking.mode === "loan" ? HoldingOrigin.LOAN : HoldingOrigin.RETURN,
    confirmedAt: await confirmationFor(
      tx,
      actor.meepleId,
      booking.memberId === actor.memberId,
    ),
  };
}

/** Bucht alle buchbaren Exemplare in einer Transaktion und liefert deren Ids. */
export async function runBulkBooking({
  gameCopyIds,
  booking,
  actor,
}: {
  gameCopyIds: string[];
  booking: BulkBooking;
  actor: { meepleId: string; memberId: string | null };
}) {
  return prisma.$transaction(
    async (tx) => {
      const { target, origin, confirmedAt } = await bookingTarget(
        tx,
        booking,
        actor,
      );
      const { movable } = await planBulkBooking(
        tx,
        gameCopyIds,
        booking.kind,
        booking.kind === "relocate" ? booking.targetUnitId : undefined,
      );
      for (const previous of movable) {
        await closeAndOpen(tx, {
          gameCopyId: previous.gameCopyId,
          previous,
          target,
          origin,
          recordedByMeepleId: actor.meepleId,
          confirmedAt,
        });
      }
      return movable.map((holding) => holding.gameCopyId);
    },
    // Eine lange Liste braucht mehr als die 5 s Standard-Timeout.
    { timeout: 120_000 },
  );
}
