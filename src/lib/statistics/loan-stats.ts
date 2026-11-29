export type LoanStatsBoardGame = {
  id: string;
  title: string;
  loanCount: number;
};

export type MostBorrowedGame = {
  boardGameId: string;
  title: string;
  count: number;
};

/**
 * Anonymised: counts only, no meeple references. Liest die Zähler
 * `BoardGame.loanCount` (#602), nicht die Roh-Aufenthalte. Ties break stably
 * by title.
 */
export function mostBorrowedGames(
  boardGames: LoanStatsBoardGame[],
  limit = 10,
): MostBorrowedGame[] {
  return boardGames
    .filter((game) => game.loanCount > 0)
    .map((game) => ({
      boardGameId: game.id,
      title: game.title,
      count: game.loanCount,
    }))
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title))
    .slice(0, limit);
}

export type WeekdayCount = { weekday: number; count: number };

/** Summe über `BoardGame.loansByWeekday` (0 = Sunday … 6 = Saturday), always 7 entries. */
export function mostActiveLoanWeekdays(
  boardGames: { loansByWeekday: number[] }[],
): WeekdayCount[] {
  const counts = new Array(7).fill(0);
  for (const game of boardGames) {
    game.loansByWeekday.forEach((n, weekday) => {
      if (weekday < 7) counts[weekday] += n;
    });
  }
  return counts.map((count, weekday) => ({ weekday, count }));
}
