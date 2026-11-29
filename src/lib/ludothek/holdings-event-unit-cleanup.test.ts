import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { relocateGame } = await import("./holdings");

const GAME_ID = "game-1";
const MEEPLE_A = "meeple-a";

function openHolding(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "holding-1",
    gameCopyId: GAME_ID,
    unitId: null,
    vereinsmitgliedId: null,
    origin: "INITIAL",
    startedAt: new Date(),
    endedAt: null,
    confirmedAt: null,
    recordedByMeepleId: MEEPLE_A,
    note: null,
    ...overrides,
  };
}

beforeEach(() => {
  prismaMock.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(prismaMock) : Promise.all(arg as never),
  );
  prismaMock.gameCopy.findUnique.mockResolvedValue({
    id: GAME_ID,
    status: "ACTIVE",
  } as never);
  prismaMock.gameHolding.create.mockResolvedValue(openHolding() as never);
});

describe("event unit cleanup hook (#718)", () => {
  it("deletes an emptied, started event unit without history after the last game leaves", async () => {
    prismaMock.gameHolding.findFirst.mockResolvedValue(
      openHolding({ unitId: "unit-event" }) as never,
    );
    prismaMock.storageUnit.findUnique.mockImplementation((({
      where,
    }: {
      where: { id: string };
    }) =>
      Promise.resolve(
        where.id === "unit-event"
          ? {
              id: "unit-event",
              kind: "EVENT",
              eventId: "event-1",
              retiredAt: null,
              parentUnitId: null,
              event: { startsAt: new Date("2020-01-01") },
            }
          : { id: where.id, retiredAt: null },
      )) as never);
    prismaMock.storageUnit.findMany.mockResolvedValue([]);
    prismaMock.gameHolding.count.mockResolvedValue(0);

    await relocateGame({
      gameCopyId: GAME_ID,
      toUnitId: "unit-2",
      recordedByMeepleId: MEEPLE_A,
    });

    expect(prismaMock.storageUnit.delete).toHaveBeenCalledWith({
      where: { id: "unit-event" },
    });
  });
});
