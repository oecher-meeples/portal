import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const contact = { id: "meeple-booker" };
vi.mock("@/lib/members/recorded-by", () => ({
  findContactPeople: async () =>
    new Map([["meeple-booker", { name: "Booker", contact }]]),
}));

const { countUnconfirmedHoldings, getUnconfirmedHoldingsQueue } =
  await import("./unconfirmed-holdings-queue");

const WHERE = {
  endedAt: null,
  confirmedAt: null,
  origin: { in: ["LOAN", "HANDOVER", "RETURN"] },
  vereinsmitgliedId: { not: null },
};

const row = (overrides: Record<string, unknown> = {}) => ({
  id: "holding-1",
  origin: "HANDOVER",
  vereinsmitgliedId: "member-1",
  recordedByMeepleId: "meeple-booker",
  startedAt: new Date("2026-01-01"),
  gameCopy: {
    boardGame: {
      slug: "arche-nova",
      title: "Arche Nova",
      imageUrl: "https://example.org/a.jpg",
    },
  },
  vereinsmitglied: {
    firstName: "Jan",
    lastName: "Test",
    email: null,
    memberNumber: 1,
    meepleId: null,
    meeple: null,
  },
  recordedBy: { displayName: "Booker" },
  ...overrides,
});

beforeEach(() => {
  prismaMock.gameHolding.findMany.mockResolvedValue([row()] as never);
});

describe("countUnconfirmedHoldings (#290)", () => {
  it("counts open, unconfirmed holdings of both kinds", async () => {
    prismaMock.gameHolding.count.mockResolvedValue(3);

    expect(await countUnconfirmedHoldings()).toBe(3);
    expect(prismaMock.gameHolding.count).toHaveBeenCalledWith({ where: WHERE });
  });
});

describe("getUnconfirmedHoldingsQueue (#290, #859)", () => {
  it("lists image, both people and the booking time", async () => {
    expect(await getUnconfirmedHoldingsQueue()).toEqual([
      {
        id: "holding-1",
        boardGameSlug: "arche-nova",
        gameTitle: "Arche Nova",
        imageUrl: "https://example.org/a.jpg",
        isLoan: true,
        recipient: { name: "Jan Test", contact: null },
        recordedBy: { name: "Booker", contact },
        startedAt: new Date("2026-01-01"),
      },
    ]);
    expect(prismaMock.gameHolding.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: WHERE }),
    );
  });

  it("marks a pass without loan and links a reachable recipient", async () => {
    prismaMock.gameHolding.findMany.mockResolvedValue([
      row({
        origin: "RETURN",
        vereinsmitglied: {
          firstName: "Jan",
          lastName: "Test",
          email: null,
          memberNumber: 1,
          meepleId: "meeple-booker",
          meeple: { displayName: "Booker" },
        },
      }),
    ] as never);

    const [entry] = await getUnconfirmedHoldingsQueue();

    expect(entry.isLoan).toBe(false);
    expect(entry.recipient).toEqual({ name: "Jan Test", contact });
  });
});
