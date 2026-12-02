"use server";

import { findActionActor } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import { ensureMeeple } from "@/lib/members/meeples";
import { memberDisplayName } from "@/lib/members/member-display-name";
import type { MemberOption } from "@/lib/members/member-option";
import { borrowGame, HoldingConflictError } from "@/lib/ludothek/holdings";
import { handOverToExternal } from "@/lib/ludothek/holdings-external";
import {
  ANONYMER_MEEPLE_NAME,
  findAnonymerMeepleMember,
} from "@/lib/ludothek/anonymer-meeple";
import { getMembershipState } from "@/lib/members/membership-state";
import {
  requireActingMeeple,
  toResultAndRevalidate,
} from "@/lib/ludothek/holding-actions-shared";

/**
 * "An extern weitergegeben" (#333b): Freitext-Name statt Meeple-Auswahl, kein
 * Ablehnen-Pfad — schließt den eigenen Aufenthalt und öffnet einen neuen auf
 * dem Sammelkonto "Anonymer Meeple". Jedes Meeple darf das für sein eigenes
 * Exemplar (self-service), keine `games:manage`-Beschränkung.
 */
export async function scanHandOverToExternal(
  gameCopyId: string,
  externalName: string,
) {
  const { meeple } = await requireActingMeeple();

  return toResultAndRevalidate(async () => {
    const anonymerMeeple = await findAnonymerMeepleMember();
    if (!anonymerMeeple) {
      throw new HoldingConflictError(
        `Sammelkonto "${ANONYMER_MEEPLE_NAME}" fehlt — bitte den Seed erneut ausführen.`,
      );
    }
    return handOverToExternal({
      gameCopyId,
      externalName,
      anonymerMeepleVereinsmitgliedId: anonymerMeeple.id,
      recordedByMeepleId: meeple.id,
    });
  });
}

/**
 * „An Vereinsmitglied ausgeben" (#333a, #849, `games:manage`): Ausleihe aus
 * dem Bestand an ein Vereinsmitglied, mit oder ohne Portal-Konto.
 */
export async function scanLendToMember(gameCopyId: string, toMemberId: string) {
  const user = (await findActionActor("games:manage"))?.user;
  if (!user) return { error: "Keine Berechtigung." };
  const actor = await ensureMeeple(user);

  return toResultAndRevalidate(() =>
    borrowGame({
      gameCopyId,
      vereinsmitgliedId: toMemberId,
      recordedByMeepleId: actor.id,
      isSelf: false,
    }),
  );
}

/**
 * Vereinsmitglieder für „An Vereinsmitglied ausgeben" (`games:manage`): jedes
 * `Member` mit und ohne Meeple-Konto. Ausgetretene fehlen (#405), ebenso das
 * Sammelkonto — es ist kein Vereinsmitglied, an das man ausgibt.
 */
export async function scanListMembers(): Promise<MemberOption[]> {
  const user = (await findActionActor("games:manage"))?.user;
  if (!user) return [];

  const members = await prisma.member.findMany({
    where: { OR: [{ meepleId: null }, { meeple: { anonymizedAt: null } }] },
    orderBy: { memberNumber: "asc" },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      meepleId: true,
      resignedAt: true,
      membershipEndsAt: true,
      meeple: {
        select: { displayName: true, anonymizedAt: true, neonAuthUserId: true },
      },
    },
  });

  return members
    .filter(
      (member) =>
        member.meeple?.displayName !== ANONYMER_MEEPLE_NAME &&
        getMembershipState({
          ...member,
          anonymizedAt: member.meeple?.anonymizedAt ?? null,
        }) !== "ausgetreten",
    )
    .map((member) => {
      const displayName = memberDisplayName(member);
      const nickname = member.meeple?.displayName ?? null;
      return {
        id: member.id,
        displayName,
        // Nur bei abweichendem Meeple-Anzeigenamen (#878).
        nickname: nickname && nickname !== displayName ? nickname : null,
        hasAccount: (member.meeple?.neonAuthUserId ?? null) !== null,
      };
    });
}
