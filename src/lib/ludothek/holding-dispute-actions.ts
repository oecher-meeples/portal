"use server";

import { revalidatePath } from "next/cache";
import { GameDisputeResolution, HoldingOrigin } from "@prisma/client";
import { findActionActor } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import { toResult } from "@/lib/utils/action-result";
import { closeAndOpen, requireOpenHolding } from "@/lib/ludothek/holdings";
import {
  markDisputeResolved,
  rejectHolding,
  requireOpenDispute,
} from "@/lib/ludothek/holding-disputes";
import {
  requireActingMeeple,
  requireOwnMember,
} from "@/lib/ludothek/holding-actions-shared";
import { listAssignableMembers } from "@/lib/ludothek/anonymous-loans";
import { findAnonymerMeepleMember } from "@/lib/ludothek/anonymer-meeple";
import { deinventoriseGameCopy } from "@/lib/ludothek/game-copies";
import { HoldingConflictError } from "@/lib/ludothek/errors";
import type { HandoverMode } from "@/lib/ludothek/handover-mode";

function revalidateDisputes() {
  revalidatePath("/dashboard");
  revalidatePath("/admin");
  revalidatePath("/admin/bestand");
  revalidatePath("/admin/bestand/klaerung");
  revalidatePath("/ludothek");
}

/** „Ablehnen" durch die empfangende Person (#856). */
export async function rejectOwnHolding(holdingId: string, reason: string) {
  const { meeple, member } = await requireActingMeeple();

  const result = await toResult(() =>
    rejectHolding({
      holdingId,
      memberId: requireOwnMember(member).id,
      meepleId: meeple.id,
      reason,
    }),
  );
  if ("success" in result) revalidateDisputes();
  return result;
}

/** Abschluss nur durch den Spielewart: Buchung und Fall in einer Transaktion. */
async function resolveByBooking(
  disputeId: string,
  resolution: GameDisputeResolution,
  booking: (previousHolderId: string | null) => {
    target: { unitId: string } | { vereinsmitgliedId: string };
    origin: HoldingOrigin;
  },
) {
  const actor = await findActionActor("games:manage");
  if (!actor) return { error: "Keine Berechtigung." };

  const result = await toResult(() =>
    prisma.$transaction(async (tx) => {
      const dispute = await requireOpenDispute(tx, disputeId);
      const previous = await requireOpenHolding(tx, dispute.gameCopyId);
      // Erst abschließen, dann buchen: die Buchung ist sonst gesperrt.
      await markDisputeResolved(tx, disputeId, resolution, actor.meeple.id);
      return closeAndOpen(tx, {
        gameCopyId: dispute.gameCopyId,
        previous,
        ...booking(previous.vereinsmitgliedId),
        recordedByMeepleId: actor.meeple.id,
        confirmedAt: new Date(),
      });
    }),
  );
  if ("success" in result) revalidateDisputes();
  return result;
}

export async function assignDisputedCopy(
  disputeId: string,
  memberId: string,
  mode: HandoverMode,
) {
  const anonymous = await findAnonymerMeepleMember();
  if (
    memberId === anonymous?.id ||
    !(await listAssignableMembers()).some((member) => member.id === memberId)
  ) {
    return {
      error: new HoldingConflictError("Bitte ein Vereinsmitglied wählen.")
        .message,
    };
  }
  return resolveByBooking(disputeId, GameDisputeResolution.ASSIGNED, () => ({
    target: { vereinsmitgliedId: memberId },
    origin: mode === "loan" ? HoldingOrigin.HANDOVER : HoldingOrigin.RETURN,
  }));
}

export async function storeDisputedCopy(disputeId: string, unitId: string) {
  return resolveByBooking(
    disputeId,
    GameDisputeResolution.STORED,
    (previousHolderId) => ({
      target: { unitId },
      origin: previousHolderId
        ? HoldingOrigin.RETURN
        : HoldingOrigin.RELOCATION,
    }),
  );
}

/** Deinventarisieren geht nur mit Kommentar. */
export async function deinventoriseDisputedCopy(
  disputeId: string,
  comment: string,
) {
  const actor = await findActionActor("games:manage");
  if (!actor) return { error: "Keine Berechtigung." };
  if (!comment.trim()) return { error: "Bitte einen Kommentar angeben." };

  const dispute = await prisma.gameHoldingDispute.findUnique({
    where: { id: disputeId },
  });
  if (!dispute || dispute.resolvedAt) {
    return { error: "Dieser Klärungsfall ist nicht mehr offen." };
  }
  const deinventorised = await deinventoriseGameCopy(
    dispute.gameCopyId,
    comment,
  );
  if ("error" in deinventorised) return deinventorised;
  await markDisputeResolved(
    prisma,
    disputeId,
    GameDisputeResolution.DEINVENTARISED,
    actor.meeple.id,
    comment,
  );
  revalidateDisputes();
  return { success: true as const };
}
