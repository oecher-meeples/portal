import { describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { loadUnitOverview } = await import("./unit-overview");

const unit = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  code: id,
  kind: "BOX",
  label: id,
  parentUnitId: null,
  codeAliases: [],
  locationNote: null,
  category: null,
  retiredAt: null,
  keeperMeepleId: null,
  keeper: null,
  ...over,
});

describe("loadUnitOverview (#1041)", () => {
  it("builds tree rows with inherited keeper, games and the recall list", async () => {
    prismaMock.storageUnit.findMany.mockResolvedValue([
      unit("keller", {
        keeperMeepleId: "m-1",
        keeper: { displayName: "Kim" },
      }),
      unit("box", { parentUnitId: "keller" }),
      unit("fest", { kind: "EVENT" }),
    ] as never);
    prismaMock.gameHolding.findMany
      .mockResolvedValueOnce([
        {
          unitId: "box",
          unit: { code: "box" },
          gameCopy: {
            id: "c",
            inventoryNumber: 7,
            status: "ACTIVE",
            boardGame: { id: "g", slug: "azul", title: "Azul", imageUrl: null },
            disputes: [],
          },
        },
      ] as never)
      .mockResolvedValueOnce([{ vereinsmitgliedId: "member-1" }] as never);
    prismaMock.meeple.findMany.mockResolvedValue([
      {
        id: "m-1",
        displayName: "Kim",
        anonymizedAt: null,
        member: {
          id: "member-1",
          resignedAt: new Date("2020-01-01"),
          membershipEndsAt: new Date("2020-02-01"),
        },
      },
    ] as never);

    const overview = await loadUnitOverview();

    expect(overview.rows[1]).toMatchObject({
      keeperName: "Kim",
      keeperInheritedFrom: "keller",
      effectiveKeeperMeepleId: "m-1",
      gameCount: 1,
      deinventorisedCount: 0,
      gameSearchText: "Azul 7",
    });
    expect(overview.moveOptions[2]).toMatchObject({ event: true });
    expect(overview.resignedHolders).toEqual([
      { meepleName: "Kim", gameCount: 1, unitCount: 1 },
    ]);
    expect(overview.keeperOptions).toEqual([{ id: "m-1", displayName: "Kim" }]);
  });
});
