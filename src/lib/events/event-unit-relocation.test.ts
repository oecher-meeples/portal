import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const closeAndOpenMock = vi.fn();
const ensureUnsortiertUnitMock = vi.fn();
vi.mock("@/lib/ludothek/holdings", () => ({
  closeAndOpen: (...args: unknown[]) => closeAndOpenMock(...args),
  ensureUnsortiertUnit: (...args: unknown[]) =>
    ensureUnsortiertUnitMock(...args),
}));

const { moveDirectEventGamesToUnsortiert, previewDirectEventGamesMove } =
  await import("./event-unit-relocation");

function holding(id: string, gameCopyId: string, title: string) {
  return { id, gameCopyId, gameCopy: { boardGame: { title } } };
}

beforeEach(() => {
  prismaMock.$transaction.mockImplementation(((
    fn: (tx: typeof prismaMock) => unknown,
  ) => fn(prismaMock)) as never);
  prismaMock.storageUnit.findUnique.mockResolvedValue({
    id: "unit-event",
  } as never);
  prismaMock.gameHolding.findMany.mockResolvedValue([
    holding("h1", "copy-1", "Catan"),
    holding("h2", "copy-2", "Azul"),
    holding("h3", "copy-3", "Carcassonne"),
  ] as never);
  prismaMock.eventLoan.findMany.mockResolvedValue([
    { gameCopyId: "copy-2" },
  ] as never);
  prismaMock.gameHolding.findUniqueOrThrow.mockImplementation((({
    where,
  }: {
    where: { id: string };
  }) => Promise.resolve({ id: where.id })) as never);
  ensureUnsortiertUnitMock.mockResolvedValue({ id: "unsortiert" });
  closeAndOpenMock.mockReset();
});

describe("moveDirectEventGamesToUnsortiert (#718)", () => {
  it("moves only games directly in the event unit and skips open loans", async () => {
    const result = await moveDirectEventGamesToUnsortiert({
      eventId: "event-1",
      actorMeepleId: "meeple-1",
    });

    expect(result).toEqual({
      moved: 2,
      skippedOnLoan: [{ gameCopyId: "copy-2", title: "Azul" }],
    });
    expect(prismaMock.gameHolding.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { unitId: "unit-event", endedAt: null },
      }),
    );
    expect(closeAndOpenMock).toHaveBeenCalledTimes(2);
    expect(closeAndOpenMock).toHaveBeenCalledWith(
      prismaMock,
      expect.objectContaining({
        gameCopyId: "copy-1",
        target: { unitId: "unsortiert" },
        origin: "RELOCATION",
        recordedByMeepleId: "meeple-1",
      }),
    );
  });

  it("does nothing without an event unit", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);

    const result = await moveDirectEventGamesToUnsortiert({
      eventId: "event-1",
      actorMeepleId: "meeple-1",
    });

    expect(result).toEqual({ moved: 0, skippedOnLoan: [] });
    expect(closeAndOpenMock).not.toHaveBeenCalled();
  });

  it("books nothing if every game is on loan", async () => {
    prismaMock.eventLoan.findMany.mockResolvedValue([
      { gameCopyId: "copy-1" },
      { gameCopyId: "copy-2" },
      { gameCopyId: "copy-3" },
    ] as never);

    const result = await moveDirectEventGamesToUnsortiert({
      eventId: "event-1",
      actorMeepleId: "meeple-1",
    });

    expect(result.moved).toBe(0);
    expect(result.skippedOnLoan).toHaveLength(3);
    expect(ensureUnsortiertUnitMock).not.toHaveBeenCalled();
  });
});

describe("previewDirectEventGamesMove (#718)", () => {
  it("reports the same split as the move", async () => {
    expect(await previewDirectEventGamesMove("event-1")).toEqual({
      movableCount: 2,
      skippedOnLoan: [{ gameCopyId: "copy-2", title: "Azul" }],
    });
    expect(closeAndOpenMock).not.toHaveBeenCalled();
  });
});
