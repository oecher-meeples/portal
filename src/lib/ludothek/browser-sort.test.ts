import { describe, expect, it } from "vitest";
import {
  DEFAULT_LUDOTHEK_SORT,
  nextSort,
  parseStoredSort,
  serializeSort,
  sortUrlPatch,
  parseLudothekSort,
  pickNewestCopy,
  sortLudothekGames,
  type LudothekSortData,
} from "./browser-sort";
import { parseLudothekSearchParams } from "./browser";

function game(
  id: string,
  boardGameId: string,
  title: string,
  extra: { averageRating?: number | null; weight?: number | null } = {},
) {
  return {
    id,
    boardGameId,
    title,
    averageRating: extra.averageRating ?? null,
    weight: extra.weight ?? null,
  };
}

const data = (overrides: Partial<LudothekSortData>): LudothekSortData => ({
  newestAcquiredOn: null,
  newestInventoryNumber: null,
  loanCount: 0,
  lastLoanedAt: null,
  ...overrides,
});

const titles = (games: { title: string }[]) => games.map((g) => g.title);
const NO_DATA = new Map<string, LudothekSortData>();

describe("sortLudothekGames – rating/weight", () => {
  const games = [
    game("c1", "b", "B", { averageRating: 7, weight: 3 }),
    game("c2", "a", "A", { averageRating: 8.5, weight: 1.5 }),
    game("c3", "c", "C", { averageRating: null, weight: null }),
    game("c4", "d", "D", { averageRating: 6, weight: 4 }),
  ];

  it("sorts rating descending, nulls last", () => {
    expect(
      titles(sortLudothekGames(games, { key: "rating", dir: "desc" }, NO_DATA)),
    ).toEqual(["A", "B", "D", "C"]);
  });

  it("sorts rating ascending, nulls still last", () => {
    expect(
      titles(sortLudothekGames(games, { key: "rating", dir: "asc" }, NO_DATA)),
    ).toEqual(["D", "B", "A", "C"]);
  });

  it("sorts weight both directions, nulls last", () => {
    expect(
      titles(sortLudothekGames(games, { key: "weight", dir: "desc" }, NO_DATA)),
    ).toEqual(["D", "B", "A", "C"]);
    expect(
      titles(sortLudothekGames(games, { key: "weight", dir: "asc" }, NO_DATA)),
    ).toEqual(["A", "B", "D", "C"]);
  });

  it("breaks ties by title", () => {
    const tied = [
      game("1", "z", "Zeta", { averageRating: 7 }),
      game("2", "a", "Alpha", { averageRating: 7 }),
    ];
    expect(
      titles(sortLudothekGames(tied, { key: "rating", dir: "desc" }, NO_DATA)),
    ).toEqual(["Alpha", "Zeta"]);
  });

  it("does not change the result set", () => {
    const sorted = sortLudothekGames(
      games,
      { key: "rating", dir: "desc" },
      NO_DATA,
    );
    expect(sorted).toHaveLength(games.length);
    expect(new Set(sorted.map((g) => g.id))).toEqual(
      new Set(games.map((g) => g.id)),
    );
  });
});

describe("sortLudothekGames – popular / hot / new", () => {
  const games = [game("1", "a", "A"), game("2", "b", "B"), game("3", "c", "C")];

  it("popular: by loanCount, titles without loans last", () => {
    const map = new Map([
      ["a", data({ loanCount: 2 })],
      ["b", data({ loanCount: 9 })],
      ["c", data({ loanCount: 0 })],
    ]);
    expect(
      titles(sortLudothekGames(games, { key: "popular", dir: "desc" }, map)),
    ).toEqual(["B", "A", "C"]);
    expect(
      titles(sortLudothekGames(games, { key: "popular", dir: "asc" }, map)),
    ).toEqual(["A", "B", "C"]);
  });

  it("hot: by lastLoanedAt, never loaned last", () => {
    const map = new Map([
      ["a", data({ lastLoanedAt: new Date("2026-01-01") })],
      ["b", data({ lastLoanedAt: new Date("2026-06-01") })],
      ["c", data({})],
    ]);
    expect(
      titles(sortLudothekGames(games, { key: "hot", dir: "desc" }, map)),
    ).toEqual(["B", "A", "C"]);
    expect(
      titles(sortLudothekGames(games, { key: "hot", dir: "asc" }, map)),
    ).toEqual(["A", "B", "C"]);
  });

  it("new: by acquiredOn, then inventory number; nulls last", () => {
    const map = new Map([
      [
        "a",
        data({
          newestAcquiredOn: new Date("2026-01-01"),
          newestInventoryNumber: 5,
        }),
      ],
      [
        "b",
        data({
          newestAcquiredOn: new Date("2026-01-01"),
          newestInventoryNumber: 9,
        }),
      ],
      ["c", data({})],
    ]);
    expect(
      titles(sortLudothekGames(games, { key: "new", dir: "desc" }, map)),
    ).toEqual(["B", "A", "C"]);
    expect(
      titles(sortLudothekGames(games, { key: "new", dir: "asc" }, map)),
    ).toEqual(["A", "B", "C"]);
  });

  it("keeps copies of a title together, in input order", () => {
    const copies = [
      game("a1", "a", "A"),
      game("b1", "b", "B"),
      game("a2", "a", "A"),
    ];
    const map = new Map([
      ["a", data({ loanCount: 1 })],
      ["b", data({ loanCount: 5 })],
    ]);
    expect(
      sortLudothekGames(copies, { key: "popular", dir: "desc" }, map).map(
        (g) => g.id,
      ),
    ).toEqual(["b1", "a1", "a2"]);
  });
});

describe("pickNewestCopy", () => {
  it("picks the copy acquired last (2024 vs 2026 → 2026)", () => {
    const newest = pickNewestCopy([
      { acquiredOn: new Date("2024-03-01"), inventoryNumber: 9 },
      { acquiredOn: new Date("2026-03-01"), inventoryNumber: 1 },
    ]);
    expect(newest?.acquiredOn).toEqual(new Date("2026-03-01"));
  });

  it("breaks an acquiredOn tie by inventory number", () => {
    const day = new Date("2026-03-01");
    expect(
      pickNewestCopy([
        { acquiredOn: day, inventoryNumber: 4 },
        { acquiredOn: day, inventoryNumber: 7 },
      ])?.inventoryNumber,
    ).toBe(7);
  });

  it("prefers a dated copy over an undated one", () => {
    expect(
      pickNewestCopy([
        { acquiredOn: null, inventoryNumber: 99 },
        { acquiredOn: new Date("2020-01-01"), inventoryNumber: 1 },
      ])?.inventoryNumber,
    ).toBe(1);
  });
});

describe("nextSort / parsing", () => {
  it("first click activates descending, second toggles", () => {
    const first = nextSort(undefined, "rating");
    expect(first).toEqual({ key: "rating", dir: "desc" });
    expect(nextSort(first, "rating")).toEqual({ key: "rating", dir: "asc" });
    expect(nextSort({ key: "rating", dir: "asc" }, "weight")).toEqual({
      key: "weight",
      dir: "desc",
    });
  });

  it("parses sort and dir, ignoring invalid values", () => {
    expect(parseLudothekSort("hot", "asc")).toEqual({ key: "hot", dir: "asc" });
    expect(parseLudothekSort("hot", undefined)).toEqual({
      key: "hot",
      dir: "desc",
    });
    expect(parseLudothekSort("bogus", "asc")).toBeUndefined();
    expect(parseLudothekSort(undefined, "asc")).toBeUndefined();
  });

  it("is read from the Ludothek search params", () => {
    expect(
      parseLudothekSearchParams(
        { sort: "weight", dir: "asc" },
        { internal: false },
      ).sort,
    ).toEqual({ key: "weight", dir: "asc" });
    expect(
      parseLudothekSearchParams({ sort: "x" }, { internal: false }).sort,
    ).toEqual(DEFAULT_LUDOTHEK_SORT);
  });

  it("defaults to Neu/desc without sort params (#809)", () => {
    expect(parseLudothekSearchParams({}, { internal: false }).sort).toEqual({
      key: "new",
      dir: "desc",
    });
  });
});

describe("A–Z (#808)", () => {
  it("starts ascending, others descending", () => {
    expect(nextSort(undefined, "title")).toEqual({ key: "title", dir: "asc" });
    expect(nextSort({ key: "title", dir: "asc" }, "title").dir).toBe("desc");
    expect(parseLudothekSort("title", undefined)).toEqual({
      key: "title",
      dir: "asc",
    });
    expect(sortUrlPatch({ key: "title", dir: "asc" })).toEqual({
      sort: "title",
      dir: undefined,
    });
    expect(sortUrlPatch({ key: "title", dir: "desc" }).dir).toBe("desc");
    expect(sortUrlPatch({ key: "hot", dir: "asc" }).dir).toBe("asc");
  });

  it("sorts German titles alphabetically with umlauts, titles stay grouped", () => {
    const games = [
      game("1", "b1", "Zug um Zug"),
      game("2", "b2", "Ärger"),
      game("3", "b3", "Azul"),
      game("4", "b1", "Zug um Zug"),
    ];
    const asc = sortLudothekGames(
      games,
      { key: "title", dir: "asc" },
      new Map(),
    );
    expect(asc.map((g) => g.id)).toEqual(["2", "3", "1", "4"]);
    const desc = sortLudothekGames(
      games,
      { key: "title", dir: "desc" },
      new Map(),
    );
    expect(desc[0]!.title).toBe("Zug um Zug");
  });
});

describe("stored sort (#809)", () => {
  it("round-trips and rejects invalid values", () => {
    const sort = { key: "popular", dir: "asc" } as const;
    expect(parseStoredSort(serializeSort(sort))).toEqual(sort);
    expect(parseStoredSort("bogus:asc")).toBeUndefined();
    expect(parseStoredSort("hot")).toBeUndefined();
    expect(parseStoredSort("hot:sideways")).toBeUndefined();
    expect(parseStoredSort(null)).toBeUndefined();
  });
});
