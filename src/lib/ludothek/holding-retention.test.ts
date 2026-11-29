import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { deleteOldClosedHoldings } = await import("./holding-retention");

beforeEach(() => {
  prismaMock.gameHolding.deleteMany.mockResolvedValue({ count: 3 } as never);
  prismaMock.storageUnit.deleteMany.mockResolvedValue({ count: 1 } as never);
});

describe("deleteOldClosedHoldings", () => {
  it("deletes only closed holdings that ended more than a year ago", async () => {
    const result = await deleteOldClosedHoldings(
      new Date("2027-01-02T02:00:00Z"),
    );

    expect(result).toEqual({ deleted: 3, eventUnitsDeleted: 1 });
    expect(prismaMock.gameHolding.deleteMany).toHaveBeenCalledWith({
      where: { endedAt: { not: null, lt: new Date("2026-01-02T02:00:00Z") } },
    });
  });

  it("also removes retired event units that lost their history (#718)", async () => {
    await deleteOldClosedHoldings();
    expect(prismaMock.storageUnit.deleteMany).toHaveBeenCalledWith({
      where: {
        kind: "EVENT",
        retiredAt: { not: null },
        holdings: { none: {} },
      },
    });
  });

  it("never touches counters", async () => {
    await deleteOldClosedHoldings();
    expect(prismaMock.boardGame.update).not.toHaveBeenCalled();
    expect(prismaMock.member.update).not.toHaveBeenCalled();
  });
});
