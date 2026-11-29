import { describe, expect, it } from "vitest";
import { mostActiveLoanWeekdays, mostBorrowedGames } from "./loan-stats";

const game = (id: string, title: string, loanCount: number) => ({
  id,
  title,
  loanCount,
});

describe("mostBorrowedGames", () => {
  it("ranks games by loan count, descending, skipping never-borrowed", () => {
    expect(
      mostBorrowedGames([
        game("brass", "Brass: Birmingham", 1),
        game("arche-nova", "Arche Nova", 2),
        game("catan", "Catan", 0),
      ]),
    ).toEqual([
      { boardGameId: "arche-nova", title: "Arche Nova", count: 2 },
      { boardGameId: "brass", title: "Brass: Birmingham", count: 1 },
    ]);
  });

  it("breaks ties stably by title", () => {
    expect(
      mostBorrowedGames([
        game("catan", "Catan", 1),
        game("brass", "Brass", 1),
      ]).map((g) => g.title),
    ).toEqual(["Brass", "Catan"]);
  });

  it("respects the limit", () => {
    const games = [game("a", "A", 3), game("b", "B", 2), game("c", "C", 1)];
    expect(mostBorrowedGames(games, 2)).toHaveLength(2);
  });
});

describe("mostActiveLoanWeekdays", () => {
  it("always returns 7 entries, one per weekday", () => {
    expect(mostActiveLoanWeekdays([])).toEqual(
      [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, count: 0 })),
    );
  });

  it("sums the per-game histograms element-wise", () => {
    const histogram = mostActiveLoanWeekdays([
      { loansByWeekday: [0, 2, 0, 1, 0, 0, 0] },
      { loansByWeekday: [0, 1, 0, 0, 0, 0, 4] },
    ]);
    expect(histogram[1]).toEqual({ weekday: 1, count: 3 });
    expect(histogram[3]).toEqual({ weekday: 3, count: 1 });
    expect(histogram[6]).toEqual({ weekday: 6, count: 4 });
  });
});
