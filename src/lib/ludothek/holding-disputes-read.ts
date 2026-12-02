import { prisma } from "@/lib/utils/prisma";
import { holderName } from "@/lib/ludothek/holder-name";
import {
  findContactPeople,
  type ContactPerson,
} from "@/lib/members/recorded-by";

export type DisputeRow = {
  id: string;
  gameCopyId: string;
  gameTitle: string;
  boardGameSlug: string;
  inventoryNumber: number | null;
  rejectedBy: ContactPerson;
  /** Wo das Spiel laut Rückbuchung liegt: die abgebende Person. */
  givenBy: ContactPerson | null;
  reason: string | null;
  rejectedAt: Date;
};

const COPY_SELECT = {
  inventoryNumber: true,
  boardGame: { select: { title: true, slug: true } },
  holdings: {
    where: { endedAt: null },
    take: 1,
    select: {
      vereinsmitglied: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
          meepleId: true,
          meeple: { select: { displayName: true } },
        },
      },
    },
  },
} as const;

/** Alle offenen Klärungsfälle für den Spielewart (`games:manage`). */
export async function listOpenDisputes(): Promise<DisputeRow[]> {
  const disputes = await prisma.gameHoldingDispute.findMany({
    where: { resolvedAt: null },
    orderBy: { rejectedAt: "asc" },
    include: {
      gameCopy: { select: COPY_SELECT },
      rejectedBy: { select: { displayName: true } },
    },
  });
  const contacts = await findContactPeople(
    disputes.flatMap((dispute) => {
      const giver =
        dispute.gameCopy.holdings[0]?.vereinsmitglied?.meepleId ?? null;
      return [dispute.rejectedByMeepleId, ...(giver ? [giver] : [])];
    }),
  );

  return disputes.map((dispute) => {
    const giver = dispute.gameCopy.holdings[0]?.vereinsmitglied ?? null;
    return {
      id: dispute.id,
      gameCopyId: dispute.gameCopyId,
      gameTitle: dispute.gameCopy.boardGame.title,
      boardGameSlug: dispute.gameCopy.boardGame.slug,
      inventoryNumber: dispute.gameCopy.inventoryNumber,
      rejectedBy: contacts.get(dispute.rejectedByMeepleId) ?? {
        name: dispute.rejectedBy.displayName,
        contact: null,
      },
      givenBy: giver
        ? {
            name: holderName(giver, true),
            contact: giver.meepleId
              ? (contacts.get(giver.meepleId)?.contact ?? null)
              : null,
          }
        : null,
      reason: dispute.reason,
      rejectedAt: dispute.rejectedAt,
    };
  });
}

export type OwnDispute = {
  id: string;
  gameTitle: string;
  boardGameSlug: string;
  imageUrl: string | null;
  rejectedByName: string;
  rejectedAt: Date;
};

/** Offene Fälle, bei denen das Spiel zurück bei mir liegt — für „Offene
 * Vorgänge" der abgebenden Person. */
export async function listDisputesReturnedTo(
  memberId: string,
): Promise<OwnDispute[]> {
  const disputes = await prisma.gameHoldingDispute.findMany({
    where: {
      resolvedAt: null,
      gameCopy: {
        holdings: { some: { endedAt: null, vereinsmitgliedId: memberId } },
      },
    },
    orderBy: { rejectedAt: "asc" },
    select: {
      id: true,
      rejectedAt: true,
      gameCopy: {
        select: {
          boardGame: { select: { title: true, slug: true, imageUrl: true } },
        },
      },
      rejectedBy: { select: { displayName: true } },
    },
  });
  return disputes.map((dispute) => ({
    id: dispute.id,
    gameTitle: dispute.gameCopy.boardGame.title,
    boardGameSlug: dispute.gameCopy.boardGame.slug,
    imageUrl: dispute.gameCopy.boardGame.imageUrl,
    rejectedByName: dispute.rejectedBy.displayName,
    rejectedAt: dispute.rejectedAt,
  }));
}
