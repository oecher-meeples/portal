import { describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { loadLudothekSortData } = await import("./browser-sort-data");

describe("loadLudothekSortData", () => {
  it("aggregates the newest copy per title for 'new'", async () => {
    prismaMock.boardGame.findMany.mockResolvedValue([
      {
        id: "bg-1",
        loanCount: 3,
        lastLoanedAt: null,
        copies: [
          { acquiredOn: new Date("2024-01-01"), inventoryNumber: 2 },
          { acquiredOn: new Date("2026-01-01"), inventoryNumber: 1 },
        ],
      },
    ] as never);

    const data = await loadLudothekSortData("new", ["bg-1"]);

    expect(data.get("bg-1")?.newestAcquiredOn).toEqual(new Date("2026-01-01"));
  });

  it("does not query for rating/weight (data lives on the game row)", async () => {
    prismaMock.boardGame.findMany.mockClear();
    expect((await loadLudothekSortData("rating", ["bg-1"])).size).toBe(0);
    expect(prismaMock.boardGame.findMany).not.toHaveBeenCalled();
  });
});
