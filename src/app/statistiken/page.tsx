import { requireMember } from "@/lib/auth/session";
import { IN_STOCK_COPY_WHERE } from "@/lib/ludothek/board-game-stub";
import { prisma } from "@/lib/utils/prisma";
import {
  mostActiveLoanWeekdays,
  mostBorrowedGames,
} from "@/lib/statistics/loan-stats";
import {
  countBoardGameTitles,
  countGameCopies,
} from "@/lib/statistics/inventory-stats";
import {
  checksPerMonth,
  checkStatsWindowStart,
} from "@/lib/statistics/check-stats";
import { StatistikenView } from "@/components/feature/statistiken/statistiken-view";

export default async function StatistikenPage() {
  await requireMember();

  const now = new Date();
  const [boardGames, clubCopies, privateEntries, checks] = await Promise.all([
    prisma.boardGame.findMany({
      select: {
        id: true,
        title: true,
        loanCount: true,
        loansByWeekday: true,
      },
    }),
    prisma.gameCopy.findMany({
      where: IN_STOCK_COPY_WHERE,
      select: { boardGameId: true },
    }),
    prisma.privateGameCollectionEntry.findMany({
      select: { boardGameId: true },
    }),
    // #599: nur Zeitpunkte — keine Namen, keine Exemplare.
    prisma.gameCopyCheck.findMany({
      where: { checkedAt: { gte: checkStatsWindowStart(now) } },
      select: { checkedAt: true },
    }),
  ]);
  const clubBoardGameIds = clubCopies.map((copy) => copy.boardGameId);
  const privateBoardGameIds = privateEntries.map((entry) => entry.boardGameId);

  return (
    <StatistikenView
      mostBorrowed={mostBorrowedGames(boardGames)}
      weekdays={mostActiveLoanWeekdays(boardGames)}
      titleCounts={countBoardGameTitles(clubBoardGameIds, privateBoardGameIds)}
      copyCounts={countGameCopies(clubCopies.length, privateEntries.length)}
      checksPerMonth={checksPerMonth(
        checks.map((check) => check.checkedAt),
        now,
      )}
    />
  );
}
