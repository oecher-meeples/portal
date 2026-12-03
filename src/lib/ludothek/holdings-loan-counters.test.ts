import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { borrowGame, returnGame } = await import("./holdings");

const GAME_ID = "game-1";
const UNIT_ID = "unit-1";
const MEEPLE_A = "meeple-a";
const MEMBER_A = "member-a";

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
  prismaMock.storageUnit.findUnique.mockResolvedValue({
    id: UNIT_ID,
    retiredAt: null,
  } as never);
  prismaMock.gameHolding.update.mockResolvedValue({} as never);
});

describe("closeAndOpen loan counters (#602)", () => {
  it("counts a LOAN to a Vereinsmitglied, but not a RETURN to a unit", async () => {
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      id: GAME_ID,
      status: "ACTIVE",
      boardGame: { id: "bg-1", loansByWeekday: [0, 0, 0, 0, 0, 0, 0] },
    } as never);
    prismaMock.gameHolding.findFirst.mockResolvedValue(
      openHolding({ unitId: UNIT_ID }) as never,
    );
    prismaMock.gameHolding.create.mockResolvedValue(
      openHolding({
        id: "holding-2",
        vereinsmitgliedId: MEMBER_A,
        origin: "LOAN",
        confirmedAt: new Date(),
      }) as never,
    );
    await borrowGame({
      gameCopyId: GAME_ID,
      vereinsmitgliedId: MEMBER_A,
      recordedByMeepleId: MEEPLE_A,
      isSelf: true,
    });
    expect(prismaMock.boardGame.update).toHaveBeenCalledTimes(1);
    expect(prismaMock.member.update).toHaveBeenCalledWith({
      where: { id: MEMBER_A },
      data: { loanCount: { increment: 1 } },
    });

    prismaMock.boardGame.update.mockClear();
    prismaMock.gameHolding.findFirst.mockResolvedValue(
      openHolding({
        vereinsmitgliedId: MEMBER_A,
        origin: "LOAN",
        loanCountedAt: new Date(),
      }) as never,
    );
    prismaMock.gameHolding.create.mockResolvedValue(
      openHolding({ unitId: UNIT_ID, origin: "RETURN" }) as never,
    );
    await returnGame({
      gameCopyId: GAME_ID,
      unitId: UNIT_ID,
      recordedByMeepleId: MEEPLE_A,
    } as never);
    expect(prismaMock.boardGame.update).not.toHaveBeenCalled();
  });
});
