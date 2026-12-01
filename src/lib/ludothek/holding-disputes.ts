import {
  GameDisputeResolution,
  HoldingOrigin,
  type GameHolding,
} from "@prisma/client";
import { prisma, type DbClient } from "@/lib/utils/prisma";
import { HoldingConflictError } from "@/lib/ludothek/errors";

/**
 * Klärungsfälle (#856): die empfangende Person lehnt eine unbestätigte
 * Buchung ab. Das Spiel geht zurück an die abgebende Person und ist
 * „ungeklärt", bis der Spielewart den Fall abschließt. Ein offener Fall
 * (`resolvedAt: null`) ist die einzige Quelle für „ungeklärt".
 */

export const OPEN_DISPUTE_MESSAGE =
  "Der Verbleib dieses Exemplars ist ungeklärt — nur der Spielewart kann den Fall abschließen.";

export async function requireNoOpenDispute(tx: DbClient, gameCopyId: string) {
  const open = await tx.gameHoldingDispute.findFirst({
    where: { gameCopyId, resolvedAt: null },
    select: { id: true },
  });
  if (open) throw new HoldingConflictError(OPEN_DISPUTE_MESSAGE);
}

/** An wen die Rückbuchung geht: die abgebende Person. Kam das Spiel aus
 * einer Einheit, ist es die Person, die gebucht hat. */
async function returnTarget(
  tx: DbClient,
  rejected: GameHolding,
): Promise<{ vereinsmitgliedId: string } | { unitId: string }> {
  const previous = await tx.gameHolding.findFirst({
    where: {
      gameCopyId: rejected.gameCopyId,
      id: { not: rejected.id },
      endedAt: rejected.startedAt,
    },
  });
  if (previous?.vereinsmitgliedId) {
    return { vereinsmitgliedId: previous.vereinsmitgliedId };
  }
  const recorder = await tx.member.findUnique({
    where: { meepleId: rejected.recordedByMeepleId },
    select: { id: true },
  });
  if (recorder) return { vereinsmitgliedId: recorder.id };
  if (previous?.unitId) return { unitId: previous.unitId };
  throw new HoldingConflictError(
    "Für diese Buchung gibt es niemanden, an den sie zurückgehen kann — bitte wende dich an den Spielewart.",
  );
}

export async function rejectHolding({
  holdingId,
  memberId,
  meepleId,
  reason,
}: {
  holdingId: string;
  memberId: string;
  meepleId: string;
  reason?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const holding = await tx.gameHolding.findUnique({
      where: { id: holdingId },
    });
    if (!holding || holding.endedAt) {
      throw new HoldingConflictError("Dieser Aufenthalt ist nicht mehr offen.");
    }
    if (holding.vereinsmitgliedId !== memberId) {
      throw new HoldingConflictError(
        "Nur die empfangende Person kann diese Buchung ablehnen.",
      );
    }
    // Auch die indirekte Bestätigung durch eine Folgeaktion zählt (#848).
    if (holding.confirmedAt) {
      throw new HoldingConflictError(
        "Eine bestätigte Buchung lässt sich nicht ablehnen.",
      );
    }
    await requireNoOpenDispute(tx, holding.gameCopyId);
    const target = await returnTarget(tx, holding);

    // Bewusst nicht über `endHolding`: eine abgelehnte Ausleihe zählt nie
    // (ADR-0019). Eine vor der Umstellung gezählte behält ihre Zählung.
    const now = new Date();
    await tx.gameHolding.update({
      where: { id: holding.id },
      data: { endedAt: now },
    });
    // Rückbuchung ohne neue Ausleihe, sofort bestätigt — sie selbst lässt
    // sich nicht ablehnen. Die Prüfmarkierung bleibt, wie sie ist.
    await tx.gameHolding.create({
      data: {
        gameCopyId: holding.gameCopyId,
        ...target,
        origin: HoldingOrigin.RETURN,
        startedAt: now,
        confirmedAt: now,
        recordedByMeepleId: meepleId,
        note: holding.note,
      },
    });
    return tx.gameHoldingDispute.create({
      data: {
        holdingId: holding.id,
        gameCopyId: holding.gameCopyId,
        rejectedByMeepleId: meepleId,
        reason: reason?.trim() || null,
      },
    });
  });
}

export async function requireOpenDispute(tx: DbClient, disputeId: string) {
  const dispute = await tx.gameHoldingDispute.findUnique({
    where: { id: disputeId },
  });
  if (!dispute || dispute.resolvedAt) {
    throw new HoldingConflictError("Dieser Klärungsfall ist nicht mehr offen.");
  }
  return dispute;
}

export async function markDisputeResolved(
  tx: DbClient,
  disputeId: string,
  resolution: GameDisputeResolution,
  resolvedByMeepleId: string,
  resolutionNote?: string | null,
) {
  return tx.gameHoldingDispute.update({
    where: { id: disputeId },
    data: {
      resolvedAt: new Date(),
      resolvedByMeepleId,
      resolution,
      resolutionNote: resolutionNote?.trim() || null,
    },
  });
}

export async function countOpenDisputes(): Promise<number> {
  return prisma.gameHoldingDispute.count({ where: { resolvedAt: null } });
}
