import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { findMovementEventUnit } = await import("./event-movement-target");

describe("findMovementEventUnit (#718, #741)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns the chosen event with its active unit id", async () => {
    prismaMock.storageUnit.findFirst.mockResolvedValue({
      id: "unit-1",
      event: { title: "Spieletag" },
    } as never);

    expect(await findMovementEventUnit("e1")).toEqual({
      eventId: "e1",
      title: "Spieletag",
      unitId: "unit-1",
    });
    expect(prismaMock.storageUnit.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { eventId: "e1", retiredAt: null } }),
    );
  });

  it("returns null when the event has no active unit", async () => {
    prismaMock.storageUnit.findFirst.mockResolvedValue(null);
    expect(await findMovementEventUnit("e1")).toBeNull();
  });
});

describe("loadEventMovement (#718)", () => {
  it("combines the event unit, Unsortiert and the preview", async () => {
    vi.resetModules();
    vi.doMock("@/lib/ludothek/holdings", () => ({
      ensureUnsortiertUnit: async () => ({ id: "unit-uns" }),
    }));
    vi.doMock("@/lib/events/event-unit-relocation", () => ({
      previewDirectEventGamesMove: async () => ({
        movableCount: 2,
        skippedOnLoan: [],
      }),
    }));
    prismaMock.storageUnit.findFirst.mockResolvedValue({
      id: "unit-1",
      event: { title: "Spieletag" },
    } as never);
    const { loadEventMovement } = await import("./event-movement-target");

    expect(await loadEventMovement("e1")).toEqual({
      eventId: "e1",
      eventTitle: "Spieletag",
      eventUnitId: "unit-1",
      unsortiertUnitId: "unit-uns",
      movableCount: 2,
      skippedOnLoan: [],
    });
  });
});
