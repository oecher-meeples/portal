import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";
import {
  parseWantedParams,
  wantedHref,
} from "@/lib/ludothek/wanted-by-others-params";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
const { getOpenIds, findMeeples } = vi.hoisted(() => ({
  getOpenIds: vi.fn(),
  findMeeples: vi.fn(),
}));
vi.mock("@/lib/content/lfg", () => ({
  getBoardGameIdsWithOpenLfgPosts: getOpenIds,
}));
vi.mock("@/lib/ludothek/shared-collection-meeples", () => ({
  findSharedCollectionMeeples: findMeeples,
}));

const { listWantedByOthers } = await import("@/lib/ludothek/wanted-by-others");

function game(id: string, title: string, extra = {}) {
  return {
    id,
    slug: id,
    title,
    imageUrl: null,
    averageRating: null,
    loanCount: 0,
    lastLoanedAt: null,
    ...extra,
  };
}

function setup() {
  asMock(prismaMock.gameWantToPlay.groupBy).mockResolvedValue([
    { boardGameId: "a", _count: { _all: 1 } },
    { boardGameId: "b", _count: { _all: 3 } },
    { boardGameId: "c", _count: { _all: 2 } },
  ] as never);
  prismaMock.boardGame.findMany.mockResolvedValue([
    game("a", "Azul", {
      averageRating: 7.8,
      loanCount: 9,
      lastLoanedAt: new Date("2026-01-01"),
    }),
    game("b", "Brass", { averageRating: 8.6, loanCount: 2 }),
    game("c", "Catan", {
      averageRating: 7.1,
      loanCount: 30,
      lastLoanedAt: new Date("2026-02-01"),
    }),
  ] as never);
  asMock(prismaMock.gameCopy.groupBy).mockResolvedValue([
    { boardGameId: "a", _count: { _all: 2 } },
  ] as never);
  asMock(prismaMock.privateGameCollectionEntry.groupBy).mockResolvedValue([
    { boardGameId: "a", _count: { _all: 1 } },
    { boardGameId: "c", _count: { _all: 5 } },
  ] as never);
  prismaMock.gameWantToPlay.findMany.mockResolvedValue([
    { boardGameId: "c" },
  ] as never);
  getOpenIds.mockResolvedValue(new Set(["b"]));
  findMeeples.mockImplementation(async () => [
    { meepleId: "viewer", name: "Ich" },
    { meepleId: "m1", name: "Anna" },
  ]);
}

const asMock = (fn: unknown) => fn as Mock;
const base = parseWantedParams({});
const titles = (page: { items: { title: string }[] }) =>
  page.items.map((item) => item.title);

beforeEach(() => {
  vi.clearAllMocks();
  setup();
});

describe("listWantedByOthers (#929)", () => {
  it("excludes the viewer and anonymised meeples in the aggregation", async () => {
    await listWantedByOthers("viewer", base);
    expect(prismaMock.gameWantToPlay.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          meepleId: { not: "viewer" },
          meeple: { anonymizedAt: null },
        }),
      }),
    );
  });

  it("sorts by meeple count descending by default and flags viewer/lfg", async () => {
    const page = await listWantedByOthers("viewer", base);
    expect(titles(page)).toEqual(["Brass", "Catan", "Azul"]);
    expect(page.items[0]).toMatchObject({ count: 3, hasOpenLfg: true });
    expect(page.items[1].markedByViewer).toBe(true);
    expect(page.items[0].meeples.map((m) => m.meepleId)).toEqual(["m1"]);
  });

  it.each([
    ["rating", ["Brass", "Azul", "Catan"]],
    ["loans", ["Catan", "Azul", "Brass"]],
    ["copies", ["Catan", "Azul", "Brass"]],
    ["recent", ["Catan", "Azul", "Brass"]],
    ["title", ["Azul", "Brass", "Catan"]],
  ])("sorts by %s", async (sort, expected) => {
    const page = await listWantedByOthers(
      "viewer",
      parseWantedParams({ sort }),
    );
    expect(titles(page)).toEqual(expected);
  });

  it("reverses with dir=asc", async () => {
    const page = await listWantedByOthers(
      "viewer",
      parseWantedParams({ sort: "count", dir: "asc" }),
    );
    expect(titles(page)).toEqual(["Azul", "Catan", "Brass"]);
  });

  it("passes filters and query into the where clause", async () => {
    await listWantedByOthers(
      "viewer",
      parseWantedParams({
        alsoMine: "1",
        iOwn: "1",
        clubOwns: "1",
        q: " az ",
      }),
    );
    const call = asMock(prismaMock.gameWantToPlay.groupBy).mock.calls[0][0] as {
      where: { boardGame: Record<string, unknown> };
    };
    expect(call.where.boardGame).toEqual({
      title: { contains: "az", mode: "insensitive" },
      wantToPlayMarks: { some: { meepleId: "viewer" } },
      privateCollectionEntries: { some: { meepleId: "viewer" } },
      copies: { some: { status: { not: "DEINVENTARISED" } } },
    });
  });

  it("returns an empty page without further queries", async () => {
    asMock(prismaMock.gameWantToPlay.groupBy).mockResolvedValue([] as never);
    const page = await listWantedByOthers("viewer", base);
    expect(page).toEqual({ items: [], total: 0, hasMore: false });
    expect(prismaMock.boardGame.findMany).not.toHaveBeenCalled();
  });

  it("pages in steps of 20 and loads people only for the page", async () => {
    const many = Array.from({ length: 25 }, (_, i) => ({
      boardGameId: `g${i}`,
      _count: { _all: 1 },
    }));
    asMock(prismaMock.gameWantToPlay.groupBy).mockResolvedValue(many as never);
    prismaMock.boardGame.findMany.mockResolvedValue(
      many.map((row, i) =>
        game(row.boardGameId, `Spiel ${String(i).padStart(2, "0")}`),
      ) as never,
    );
    const first = await listWantedByOthers("viewer", base);
    expect(first.items).toHaveLength(20);
    expect(first.hasMore).toBe(true);
    expect(findMeeples).toHaveBeenCalledTimes(20);
    const second = await listWantedByOthers(
      "viewer",
      parseWantedParams({ seiten: "2" }),
    );
    expect(second.items).toHaveLength(25);
    expect(second.hasMore).toBe(false);
  });
});

describe("wanted params", () => {
  it("falls back to defaults and omits them in the href", () => {
    expect(parseWantedParams({ sort: "bogus", seiten: "x" })).toMatchObject({
      sort: "count",
      dir: "desc",
      pages: 1,
    });
    expect(wantedHref(base)).toBe("/lfg?tab=wunsch");
    expect(
      wantedHref(
        parseWantedParams({ sort: "title", iOwn: "1", q: "az", seiten: "2" }),
      ),
    ).toBe("/lfg?tab=wunsch&sort=title&iOwn=1&q=az&seiten=2");
  });
});
