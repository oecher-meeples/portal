import { describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { getExplainerDirectory } =
  await import("@/lib/explainer/directory-queries");
const { parseDirectoryFilter, parseOnlyPresent } =
  await import("@/lib/explainer/game-list");

describe("parseOnlyPresent (#736)", () => {
  it("is true only for 1", () => {
    expect(parseOnlyPresent("1")).toBe(true);
    expect(parseOnlyPresent(undefined)).toBe(false);
    expect(parseOnlyPresent("0")).toBe(false);
  });
});

describe("parseDirectoryFilter", () => {
  it("defaults to all", () => {
    expect(parseDirectoryFilter(undefined)).toBe("all");
    expect(parseDirectoryFilter("gesucht")).toBe("wanted");
  });
});

describe("getExplainerDirectory", () => {
  it("all: only games with at least one explainer, sorted by title", async () => {
    prismaMock.boardGame.findMany.mockResolvedValue([] as never);

    await getExplainerDirectory({ filter: "all" });

    expect(prismaMock.boardGame.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { explainerGames: { some: {} } },
        orderBy: { title: "asc" },
      }),
    );
  });

  it("wanted: flagged games, also without explainers, filtered by title", async () => {
    prismaMock.boardGame.findMany.mockResolvedValue([] as never);

    await getExplainerDirectory({ filter: "wanted", query: " azu " });

    expect(prismaMock.boardGame.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          explainerWanted: true,
          title: { contains: "azu", mode: "insensitive" },
        },
      }),
    );
  });

  it("flattens explainers per game", async () => {
    prismaMock.boardGame.findMany.mockResolvedValue([
      {
        id: "g",
        title: "Azul",
        imageUrl: "u",
        slug: "azul",
        secondaryTitle: "Azul DE",
        explainerWanted: true,
        explainerGames: [
          {
            level: "BY_HEART",
            meeple: {
              id: "m",
              displayName: "Lea",
              profilePictureUrl: null,
              profilePictureVisibility: "MEMBERS",
              languages: [{ language: { name: "Deutsch" } }],
            },
          },
        ],
      },
      {
        id: "h",
        title: "Brass",
        imageUrl: null,
        slug: "brass",
        secondaryTitle: null,
        explainerWanted: true,
        explainerGames: [],
      },
    ] as never);

    const result = await getExplainerDirectory({ filter: "wanted" });

    expect(result[0]).toEqual({
      boardGameId: "g",
      boardGameTitle: "Azul",
      imageUrl: "u",
      slug: "azul",
      secondaryTitle: "Azul DE",
      wanted: true,
      explainers: [
        {
          meepleId: "m",
          displayName: "Lea",
          level: "BY_HEART",
          profilePictureUrl: null,
          profilePictureVisibility: "MEMBERS",
          languages: ["Deutsch"],
        },
      ],
      presentCount: null,
    });
    expect(result[1].explainers).toEqual([]);
  });

  describe("mit laufendem Event (#736)", () => {
    const game = (id: string, meepleIds: string[]) => ({
      id,
      title: id,
      imageUrl: null,
      slug: id,
      secondaryTitle: null,
      explainerWanted: false,
      explainerGames: meepleIds.map((m) => ({
        level: "BY_HEART",
        meeple: {
          id: m,
          displayName: m,
          profilePictureUrl: null,
          profilePictureVisibility: "MEMBERS",
          languages: [],
        },
      })),
    });

    function arrange() {
      prismaMock.explainerAttendance.findMany.mockResolvedValue([
        { meepleId: "a" },
        { meepleId: "b" },
      ] as never);
      prismaMock.boardGame.findMany.mockResolvedValue([
        game("g1", ["a", "b", "c", "d"]),
        game("g2", ["c"]),
      ] as never);
    }

    it("counts present explainers per game (2 von 4)", async () => {
      arrange();
      const result = await getExplainerDirectory({
        filter: "all",
        eventId: "e1",
      });
      expect(result.map((e) => [e.presentCount, e.explainers.length])).toEqual([
        [2, 4],
        [0, 1],
      ]);
    });

    it("onlyPresent keeps games with an attending explainer", async () => {
      arrange();
      const result = await getExplainerDirectory({
        filter: "all",
        eventId: "e1",
        onlyPresent: true,
      });
      expect(result.map((e) => e.boardGameId)).toEqual(["g1"]);
    });

    it("ignores onlyPresent without a running event", async () => {
      arrange();
      const result = await getExplainerDirectory({
        filter: "all",
        onlyPresent: true,
      });
      expect(result).toHaveLength(2);
      expect(result[0].presentCount).toBeNull();
    });
  });
});
