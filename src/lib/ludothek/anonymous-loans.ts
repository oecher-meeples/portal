import { prisma, type DbClient } from "@/lib/utils/prisma";
import { findAnonymerMeepleMember } from "@/lib/ludothek/anonymer-meeple";
import {
  countLoanOnce,
  isLoanHolding,
} from "@/lib/ludothek/holding-settlement";
import { HoldingConflictError } from "@/lib/ludothek/errors";
import { memberFullName } from "@/lib/members/member-display-name";
import { getMembershipState } from "@/lib/members/membership-state";

/**
 * Ausleihen beim Sammelkonto „Anonymer Meeple" (#854): Anzahl für das
 * Dashboard und die Zuweisung an das richtige Vereinsmitglied als
 * Buchungskorrektur.
 */

async function openAnonymousWhere() {
  const anonymous = await findAnonymerMeepleMember();
  return anonymous
    ? {
        vereinsmitgliedId: anonymous.id,
        endedAt: null,
        note: { not: null },
      }
    : null;
}

/** Offene Aufenthalte beim Sammelkonto, die eine Notiz tragen. */
export async function countOpenAnonymousLoans(): Promise<number> {
  const where = await openAnonymousWhere();
  return where ? prisma.gameHolding.count({ where }) : 0;
}

export async function findOldestAnonymousLoanStart(): Promise<Date | null> {
  const where = await openAnonymousWhere();
  if (!where) return null;
  const oldest = await prisma.gameHolding.aggregate({
    where,
    _min: { startedAt: true },
  });
  return oldest._min.startedAt;
}

export type AssignableMember = { id: string; label: string };

/** „Vorname Nachname (Nickname)" — ohne Meeple-Verknüpfung ohne Klammer. */
export function assignableMemberLabel(member: {
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  meeple: { displayName: string } | null;
}) {
  const name = memberFullName(member);
  const nickname = member.meeple?.displayName;
  if (!name) return nickname ?? member.email ?? "Unbekanntes Mitglied";
  return nickname ? `${name} (${nickname})` : name;
}

export async function listAssignableMembers(): Promise<AssignableMember[]> {
  const anonymous = await findAnonymerMeepleMember();
  const members = await prisma.member.findMany({
    where: {
      ...(anonymous ? { id: { not: anonymous.id } } : {}),
      OR: [{ meepleId: null }, { meeple: { anonymizedAt: null } }],
    },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      meepleId: true,
      resignedAt: true,
      membershipEndsAt: true,
      meeple: { select: { displayName: true, anonymizedAt: true } },
    },
  });
  return members
    .filter(
      (member) =>
        getMembershipState({
          ...member,
          anonymizedAt: member.meeple?.anonymizedAt ?? null,
        }) !== "ausgetreten",
    )
    .map((member) => ({
      id: member.id,
      label: assignableMemberLabel(member),
    }));
}

/**
 * Überschreibt offene Aufenthalte des Sammelkontos auf das gewählte
 * Vereinsmitglied: derselbe Aufenthalt, kein neuer Historieneintrag, sofort
 * bestätigt. Es ist dieselbe Ausleihe — eine schon gezählte wandert mit,
 * ohne erneut zu zählen (ADR-0019).
 */
export async function assignAnonymousHoldings({
  holdingIds,
  memberId,
}: {
  holdingIds: string[];
  memberId: string;
}) {
  const anonymous = await findAnonymerMeepleMember();
  if (!anonymous || memberId === anonymous.id) {
    throw new HoldingConflictError("Bitte ein Vereinsmitglied wählen.");
  }
  const target = (await listAssignableMembers()).find((m) => m.id === memberId);
  if (!target) {
    throw new HoldingConflictError(
      "Diesem Mitglied kann nichts zugewiesen werden.",
    );
  }

  return prisma.$transaction(async (tx) => {
    const holdings = await tx.gameHolding.findMany({
      where: {
        id: { in: holdingIds },
        vereinsmitgliedId: anonymous.id,
        endedAt: null,
      },
    });
    if (holdings.length !== holdingIds.length || holdings.length === 0) {
      throw new HoldingConflictError(
        "Die Buchungen haben sich inzwischen geändert — bitte neu laden.",
      );
    }
    for (const holding of holdings) {
      await reassign(tx, holding, anonymous.id, memberId);
    }
    return { assigned: holdings.length };
  });
}

async function reassign(
  tx: DbClient,
  holding: Parameters<typeof countLoanOnce>[1] & { id: string },
  fromMemberId: string,
  toMemberId: string,
) {
  const confirmedAt = holding!.confirmedAt ?? new Date();
  await tx.gameHolding.update({
    where: { id: holding!.id },
    data: { vereinsmitgliedId: toMemberId, confirmedAt },
  });
  const moved = { ...holding!, vereinsmitgliedId: toMemberId, confirmedAt };
  if (!holding!.loanCountedAt) {
    await countLoanOnce(tx, moved);
    return;
  }
  // Nur der Mitglieds-Zähler wandert, die Zähler des Spiels stimmen schon.
  if (!isLoanHolding(moved)) return;
  await tx.member.updateMany({
    where: { id: fromMemberId, loanCount: { gt: 0 } },
    data: { loanCount: { decrement: 1 } },
  });
  await tx.member.update({
    where: { id: toMemberId },
    data: { loanCount: { increment: 1 } },
  });
}
