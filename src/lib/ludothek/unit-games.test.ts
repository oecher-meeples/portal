import { describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { loadUnitGames } = await import("./unit-games");

const holding = (
  id: string,
  status: string,
  disputes: { id: string }[] = [],
) => ({
  unitId: "u-1",
  unit: { code: "OM-BOX-0001" },
  gameCopy: {
    id,
    inventoryNumber: 3,
    status,
    archivedAt: null,
    archivedReason: "kaputt",
    boardGame: { id: "g", slug: "azul", title: "Azul", imageUrl: null },
    disputes,
  },
});

describe("loadUnitGames (#1042)", () => {
  it("derives the condition and marks deinventorised copies", async () => {
    prismaMock.gameHolding.findMany.mockResolvedValue([
      holding("a", "ACTIVE"),
      holding("b", "MAINTENANCE"),
      holding("c", "DEINVENTARISED"),
      holding("d", "ACTIVE", [{ id: "dispute" }]),
    ] as never);

    const games = await loadUnitGames();

    expect(games.map((g) => g.zustand)).toEqual([
      "frei",
      "wartung",
      "frei",
      "ungeklaert",
    ]);
    expect(games.map((g) => g.deinventorised?.reason ?? null)).toEqual([
      null,
      null,
      "kaputt",
      null,
    ]);
  });

  it("narrows to one unit", async () => {
    prismaMock.gameHolding.findMany.mockResolvedValue([]);

    await loadUnitGames("u-1");

    expect(prismaMock.gameHolding.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { endedAt: null, unitId: "u-1" } }),
    );
  });
});
