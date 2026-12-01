import { HoldingOrigin, type GameHolding } from "@prisma/client";
import type { DbClient } from "@/lib/utils/prisma";
import { recordLoan } from "@/lib/ludothek/loan-counters";
import { HoldingConflictError } from "@/lib/ludothek/errors";
import { ANONYMER_MEEPLE_NAME } from "@/lib/ludothek/anonymer-meeple-name";

/**
 * Die eine Stelle für Bestätigung und Ausleih-Zählung eines Aufenthalts
 * (#848, #852, ADR-0019): eine Ausleihe zählt erst, wenn sie bestätigt ist
 * oder endet — und genau einmal (`GameHolding.loanCountedAt`).
 */

/**
 * A holding counts as a loan exactly when it targets a Vereinsmitglied via
 * LOAN or HANDOVER — a RETURN to a person is explicitly not a loan (see
 * CONTEXT.md "Ausleihe").
 */
export function isLoanHolding(
  holding: Pick<GameHolding, "vereinsmitgliedId" | "origin">,
) {
  return (
    Boolean(holding.vereinsmitgliedId) &&
    (holding.origin === HoldingOrigin.LOAN ||
      holding.origin === HoldingOrigin.HANDOVER)
  );
}

/** Ob das Konto hinter diesem Meeple `games:manage` hat. */
export async function meepleManagesGames(tx: DbClient, meepleId: string) {
  const meeple = await tx.meeple.findUnique({
    where: { id: meepleId },
    select: { neonAuthUserId: true },
  });
  if (!meeple?.neonAuthUserId) return false;

  const grantCount = await tx.rolePermission.count({
    where: {
      permission: { key: "games:manage" },
      role: { users: { some: { neonAuthUserId: meeple.neonAuthUserId } } },
    },
  });
  return grantCount > 0;
}

/**
 * Bestätigungszeitpunkt eines neuen Aufenthalts. Sofort bestätigt ist, wer
 * selbst empfängt (`isSelf`), wessen persönlicher QR-Code gescannt wurde
 * (#465) und alles, was der Spielewart bucht (#274, #852).
 */
export async function confirmationFor(
  tx: DbClient,
  recordedByMeepleId: string,
  isSelf: boolean,
  viaTargetQrScan = false,
): Promise<Date | null> {
  if (isSelf || viaTargetQrScan) return new Date();
  return (await meepleManagesGames(tx, recordedByMeepleId)) ? new Date() : null;
}

/** Zählt die Ausleihe, falls es eine ist und sie noch nicht gezählt wurde. */
export async function countLoanOnce(
  tx: DbClient,
  holding: GameHolding | null | undefined,
) {
  if (!holding || !isLoanHolding(holding) || holding.loanCountedAt) return;

  // Bedingtes Update: bei zwei gleichzeitigen Bestätigungen gewinnt genau eine.
  const claimed = await tx.gameHolding.updateMany({
    where: { id: holding.id, loanCountedAt: null },
    data: { loanCountedAt: new Date() },
  });
  if (claimed?.count === 0) return;

  await recordLoan(tx, {
    gameCopyId: holding.gameCopyId,
    vereinsmitgliedId: holding.vereinsmitgliedId!,
    at: holding.startedAt ?? new Date(),
  });
}

/** Jede Ausleihe markiert das Exemplar zur Kontrolle (#563, #852). */
export async function markLoanForCheck(tx: DbClient, gameCopyId: string) {
  await tx.gameCopy.update({
    where: { id: gameCopyId },
    data: { needsCompletenessCheck: true },
  });
}

/**
 * Keine Buchung auf das Sammelkonto ohne Notiz (#854) — sonst könnte der
 * Spielewart sie niemandem mehr zuordnen.
 */
export async function requireNoteForAnonymous(
  tx: DbClient,
  memberId: string,
  note: string | null | undefined,
) {
  if (note?.trim()) return;
  const member = await tx.member.findUnique({
    where: { id: memberId },
    select: {
      meeple: {
        select: { displayName: true, neonAuthUserId: true, anonymizedAt: true },
      },
    },
  });
  const meeple = member?.meeple;
  if (
    meeple?.displayName === ANONYMER_MEEPLE_NAME &&
    !meeple.neonAuthUserId &&
    !meeple.anonymizedAt
  ) {
    throw new HoldingConflictError(
      "Auf das Sammelkonto kann nur mit dem Namen der externen Person gebucht werden.",
    );
  }
}

/** Bestätigt einen offenen Aufenthalt und zählt ihn, falls es eine Ausleihe ist. */
export async function confirmAndCount(tx: DbClient, holding: GameHolding) {
  const confirmedAt = new Date();
  const updated = await tx.gameHolding.update({
    where: { id: holding.id },
    data: { confirmedAt },
  });
  await countLoanOnce(tx, { ...holding, confirmedAt });
  return updated;
}

/**
 * Implizite Bestätigung (#848): führt die empfangende Person selbst (oder der
 * Spielewart) eine Aktion mit dem Spiel aus, ist der vorherige Erhalt damit
 * bestätigt.
 */
export async function actorConfirmsHolding(
  tx: DbClient,
  holding: Pick<GameHolding, "vereinsmitgliedId" | "confirmedAt">,
  actorMeepleId: string,
) {
  if (!holding.vereinsmitgliedId || holding.confirmedAt) return false;
  const holder = await tx.member.findUnique({
    where: { id: holding.vereinsmitgliedId },
    select: { meepleId: true },
  });
  if (holder?.meepleId === actorMeepleId) return true;
  return meepleManagesGames(tx, actorMeepleId);
}

/**
 * Beendet einen Aufenthalt: bestätigt ihn, wenn die handelnde Person das darf,
 * und zählt eine Ausleihe spätestens jetzt (auch unbestätigt, ADR-0019).
 */
export async function endHolding(
  tx: DbClient,
  holding: GameHolding,
  actorMeepleId: string,
  endedAt: Date,
) {
  const confirms = await actorConfirmsHolding(tx, holding, actorMeepleId);
  await tx.gameHolding.update({
    where: { id: holding.id },
    data: { endedAt, ...(confirms ? { confirmedAt: endedAt } : {}) },
  });
  await countLoanOnce(tx, holding);
}

/** Eine Aktion, die den Aufenthalt offen lässt (Kontrolle), bestätigt ihn ebenfalls. */
export async function confirmByAction(
  tx: DbClient,
  gameCopyId: string,
  actorMeepleId: string,
) {
  const holding = await tx.gameHolding.findFirst({
    where: { gameCopyId, endedAt: null },
  });
  if (holding && (await actorConfirmsHolding(tx, holding, actorMeepleId))) {
    await confirmAndCount(tx, holding);
  }
}
