import {
  VERSION_DISPLAY_SELECT,
  versionDisplay,
} from "@/lib/ludothek/taxonomy/contributors-read";
import {
  BOARD_GAME_DISPLAY_SELECT,
  boardGameDisplayFields,
} from "@/lib/ludothek/board-game-display";
import { prisma } from "@/lib/utils/prisma";
import { IN_STOCK_COPY_WHERE } from "@/lib/ludothek/board-game-stub";
import {
  BoardGameKind,
  ProfilePictureVisibility,
  type Prisma,
} from "@prisma/client";
import {
  isLoanHolding,
  zustandFromHoldingAndUnit,
} from "@/lib/ludothek/holdings";
import {
  buildUnitAndKeeperMaps,
  formatLocationChain,
  walkUnitChain,
} from "@/lib/ludothek/holdings-lookup";
import { getExplainerCountsForGames } from "@/lib/explainer/queries";
import { getBoardGameIdsWithOpenLfgPosts } from "@/lib/content/lfg";
import type { LudothekGame } from "@/lib/ludothek/browser";
import { holderName } from "@/lib/ludothek/holder-name";

/**
 * Everything the Ludothek browser and detail page need, in one bulk query —
 * avoids an N+1 per copy for zustand/location/responsibility. One row per
 * physical copy; title-level fields (description, mechanics, …) come from
 * the shared `BoardGame`.
 *
 * `where` (#526) engt die Exemplare ein, z. B. auf einen Titel
 * (`{ boardGame: { slug } }`) für die Detailseite — deinventarisierte
 * Exemplare bleiben immer draußen.
 */
export async function buildLudothekGames({
  where,
  seesRealNames = false,
}: {
  where?: Prisma.GameCopyWhereInput;
  /** Echte Namen der Halter (#854) — nur mit `games:manage` auf `true`. */
  seesRealNames?: boolean;
} = {}): Promise<LudothekGame[]> {
  const [copies, units] = await Promise.all([
    prisma.gameCopy.findMany({
      where: { ...where, ...IN_STOCK_COPY_WHERE },
      // Default sort: highest-rated first, titles without a rating last (#214).
      orderBy: [
        { boardGame: { averageRating: { sort: "desc", nulls: "last" } } },
        { boardGame: { title: "asc" } },
      ],
      include: {
        version: VERSION_DISPLAY_SELECT,
        includedExpansions: {
          select: {
            boardGame: {
              select: { id: true, title: true, slug: true, imageUrl: true },
            },
          },
        },
        boardGame: {
          include: {
            ...BOARD_GAME_DISPLAY_SELECT.include,
            baseGameCollections: {
              include: {
                expansion: {
                  select: { id: true, title: true, slug: true, imageUrl: true },
                },
              },
            },
            expansionCollections: {
              include: {
                baseGame: {
                  select: { id: true, title: true, slug: true, imageUrl: true },
                },
              },
            },
          },
        },
        disputes: {
          where: { resolvedAt: null },
          select: { rejectedBy: { select: { displayName: true } } },
        },
        holdings: {
          where: { endedAt: null },
          include: {
            unit: true,
            vereinsmitglied: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                meeple: {
                  select: {
                    id: true,
                    displayName: true,
                    neonAuthUserId: true,
                    profilePictureUrl: true,
                    profilePictureVisibility: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.storageUnit.findMany({
      select: {
        id: true,
        label: true,
        parentUnitId: true,
        keeperMeepleId: true,
      },
    }),
  ]);

  const uniqueBoardGameIds = [...new Set(copies.map((c) => c.boardGame.id))];
  const [explainerCounts, boardGameIdsWithOpenLfg] = await Promise.all([
    getExplainerCountsForGames(uniqueBoardGameIds),
    getBoardGameIdsWithOpenLfgPosts(uniqueBoardGameIds),
  ]);

  const { unitById, keeperNameById, keeperProfileById } =
    await buildUnitAndKeeperMaps(units);

  return copies.map((copy) => {
    const boardGame = copy.boardGame;
    const holding = copy.holdings[0] ?? null;
    const dispute = copy.disputes?.[0] ?? null;
    // „Ungeklärt" nennt neben dem Halter, wer abgelehnt hat (#856).
    const disputeNote = dispute
      ? `abgelehnt von ${dispute.rejectedBy.displayName}`
      : "";
    const base = {
      id: copy.id,
      ...boardGameDisplayFields(boardGame),
      slug: copy.slug,
      condition: copy.condition,
      ruleBookLanguages: copy.ruleBookLanguages,
      inventoryNumber: copy.inventoryNumber,
      versionId: copy.versionId,
      displayLanguage: copy.displayLanguage,
      ...versionDisplay(copy.version),
      baseGames: boardGame.expansionCollections.map((c) => c.baseGame),
      expansions: boardGame.baseGameCollections.map((c) => c.expansion),
      includedExpansions: (copy.includedExpansions ?? []).map(
        (row) => row.boardGame,
      ),
      explainerCount: explainerCounts.get(boardGame.id) ?? 0,
      hasOpenLfg: boardGameIdsWithOpenLfg.has(boardGame.id),
      isPrivate: false,
    };

    if (!holding) {
      return {
        ...base,
        zustand: "nicht-erfasst" as const,
        isLoanedOut: false,
        responsibleMeepleId: null,
        responsibleName: null,
        responsibleProfilePictureUrl: null,
        responsibleProfilePictureVisibility: ProfilePictureVisibility.INTERN,
        isUnconfirmed: false,
        unitChain: "",
        locationChain: "",
      };
    }

    if (holding.vereinsmitgliedId) {
      const responsibleName = holding.vereinsmitglied
        ? holderName(holding.vereinsmitglied, seesRealNames)
        : "Vereinsmitglied";
      const responsibleMeeple = holding.vereinsmitglied?.meeple;
      return {
        ...base,
        zustand: zustandFromHoldingAndUnit(
          holding,
          null,
          copy.status,
          holding.vereinsmitglied,
          Boolean(dispute),
        ),
        isLoanedOut: isLoanHolding(holding),
        // Nur ein erreichbares (verfügbares) Vereinsmitglied hat eine
        // kontaktierbare Meeple-Id — sonst gibt es niemanden, den der
        // ContactDialog anschreiben könnte (#333).
        responsibleMeepleId: responsibleMeeple?.id ?? null,
        responsibleName,
        // (#412) Nur gesetzt, wenn das Meeple auch tatsächlich erreichbar
        // ist (s. o.) — sonst gibt es ohnehin keinen ContactDialog dafür.
        responsibleProfilePictureUrl:
          responsibleMeeple?.profilePictureUrl ?? null,
        responsibleProfilePictureVisibility:
          responsibleMeeple?.profilePictureVisibility ??
          ProfilePictureVisibility.INTERN,
        // #456: nach einer Weitergabe unbestätigt, bis die empfangende
        // Person die Übernahme aktiv bestätigt.
        isUnconfirmed: !holding.confirmedAt,
        unitChain: disputeNote,
        locationChain: formatLocationChain({
          responsibleName,
          unitChain: disputeNote,
        }),
      };
    }

    const { unitChain, keeperMeepleId } = walkUnitChain(
      holding.unitId!,
      unitById,
    );
    const responsibleName = keeperMeepleId
      ? (keeperNameById.get(keeperMeepleId) ?? null)
      : null;
    const keeperProfile = keeperMeepleId
      ? keeperProfileById.get(keeperMeepleId)
      : null;
    return {
      ...base,
      zustand: zustandFromHoldingAndUnit(
        holding,
        holding.unit,
        copy.status,
        null,
        Boolean(dispute),
      ),
      isLoanedOut: false,
      responsibleMeepleId: keeperMeepleId,
      responsibleName,
      responsibleProfilePictureUrl: keeperProfile?.profilePictureUrl ?? null,
      responsibleProfilePictureVisibility:
        keeperProfile?.profilePictureVisibility ??
        ProfilePictureVisibility.INTERN,
      isUnconfirmed: !holding.confirmedAt,
      unitChain,
      locationChain: formatLocationChain({ responsibleName, unitChain }),
    };
  });
}

/** Live count of base-game titles with at least one club copy that is not
 * deinventarised, for the homepage subtitle (#97, #980). */
export async function countBoardGameTitles(): Promise<number> {
  return prisma.boardGame.count({
    where: {
      kind: BoardGameKind.BOARDGAME,
      copies: { some: IN_STOCK_COPY_WHERE },
    },
  });
}

/** Rounds down to the nearest hundred so the subtitle never overstates the inventory. */
export function roundDownToHundred(count: number): number {
  return Math.floor(count / 100) * 100;
}
