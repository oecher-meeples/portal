import { prisma } from "@/lib/utils/prisma";
import { holderName } from "@/lib/ludothek/holder-name";
import { isLoanHolding } from "@/lib/ludothek/holding-settlement";
import {
  findContactPeople,
  type ContactPerson,
} from "@/lib/members/recorded-by";

export type UnconfirmedHoldingRow = {
  id: string;
  boardGameSlug: string;
  gameTitle: string;
  imageUrl: string | null;
  /** Mit oder ohne Ausleihe (#859). */
  isLoan: boolean;
  recipient: ContactPerson;
  recordedBy: ContactPerson;
  startedAt: Date;
};

/** Beide Arten (#852): Weitergaben mit und ohne Ausleihe. */
const UNCONFIRMED_ORIGINS = ["LOAN", "HANDOVER", "RETURN"] as const;

const UNCONFIRMED_WHERE = {
  endedAt: null,
  confirmedAt: null,
  origin: { in: [...UNCONFIRMED_ORIGINS] },
  vereinsmitgliedId: { not: null },
};

/** Für die StatTile auf `/admin/bestand` (analog `countActiveMeepleHoldings()`). */
export async function countUnconfirmedHoldings(): Promise<number> {
  return prisma.gameHolding.count({ where: UNCONFIRMED_WHERE });
}

/** Beginn der ältesten offenen Übergabe — für die Dringlichkeit (#858). */
export async function findOldestUnconfirmedStart(): Promise<Date | null> {
  const oldest = await prisma.gameHolding.aggregate({
    where: UNCONFIRMED_WHERE,
    _min: { startedAt: true },
  });
  return oldest._min.startedAt;
}

/**
 * Offene, unbestätigte Übergaben für die Spielewart-Antrags-Queue auf
 * `/admin/bestand/unbestaetigt` (#290, seit #852 beide Arten). Die Seite ist
 * `games:manage` vorbehalten: echte Namen.
 */
export async function getUnconfirmedHoldingsQueue(): Promise<
  UnconfirmedHoldingRow[]
> {
  const holdings = await prisma.gameHolding.findMany({
    where: UNCONFIRMED_WHERE,
    orderBy: { startedAt: "asc" },
    include: {
      gameCopy: {
        select: {
          boardGame: { select: { slug: true, title: true, imageUrl: true } },
        },
      },
      vereinsmitglied: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
          memberNumber: true,
          meepleId: true,
          meeple: { select: { displayName: true } },
        },
      },
      recordedBy: { select: { displayName: true } },
    },
  });

  const contacts = await findContactPeople(
    holdings.flatMap((holding) => [
      holding.recordedByMeepleId,
      ...(holding.vereinsmitglied?.meepleId
        ? [holding.vereinsmitglied.meepleId]
        : []),
    ]),
  );

  return holdings.map((holding) => {
    const member = holding.vereinsmitglied!;
    const recipientContact = member.meepleId
      ? contacts.get(member.meepleId)?.contact
      : null;
    return {
      id: holding.id,
      boardGameSlug: holding.gameCopy.boardGame.slug,
      gameTitle: holding.gameCopy.boardGame.title,
      imageUrl: holding.gameCopy.boardGame.imageUrl,
      isLoan: isLoanHolding(holding),
      recipient: {
        name: holderName(member, true),
        contact: recipientContact ?? null,
      },
      recordedBy: contacts.get(holding.recordedByMeepleId) ?? {
        name: holding.recordedBy.displayName,
        contact: null,
      },
      startedAt: holding.startedAt,
    };
  });
}
