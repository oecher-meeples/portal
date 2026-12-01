import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { rejectHolding } = await import("./holding-disputes");
const { relocateGame } = await import("./holdings");

const ME = "member-ben";
const GIVER = "member-anna";
const STARTED = new Date("2026-11-30T10:00:00Z");

const rejected = (overrides: Record<string, unknown> = {}) => ({
  id: "holding-2",
  gameCopyId: "copy-1",
  unitId: null,
  vereinsmitgliedId: ME,
  origin: "HANDOVER",
  startedAt: STARTED,
  endedAt: null,
  confirmedAt: null,
  recordedByMeepleId: "meeple-anna",
  note: null,
  loanCountedAt: null,
  ...overrides,
});

const reject = (memberId = ME) =>
  rejectHolding({
    holdingId: "holding-2",
    memberId,
    meepleId: "meeple-ben",
    reason: "  nie bekommen ",
  });

beforeEach(() => {
  prismaMock.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(prismaMock) : Promise.all(arg as never),
  );
  prismaMock.gameHolding.findUnique.mockResolvedValue(rejected() as never);
  prismaMock.gameHolding.findFirst.mockResolvedValue({
    vereinsmitgliedId: GIVER,
    unitId: null,
  } as never);
  prismaMock.gameHoldingDispute.findFirst.mockResolvedValue(null);
});

describe("rejectHolding (#856)", () => {
  it("books the game back to the giving person without a new loan", async () => {
    await reject();

    expect(prismaMock.gameHolding.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        vereinsmitgliedId: GIVER,
        origin: "RETURN",
        confirmedAt: expect.any(Date),
      }),
    });
    expect(prismaMock.gameHoldingDispute.create).toHaveBeenCalledWith({
      data: {
        holdingId: "holding-2",
        gameCopyId: "copy-1",
        rejectedByMeepleId: "meeple-ben",
        reason: "nie bekommen",
      },
    });
  });

  it("never counts the rejected loan and keeps the check flag", async () => {
    await reject();

    expect(prismaMock.gameHolding.update).toHaveBeenCalledWith({
      where: { id: "holding-2" },
      data: { endedAt: expect.any(Date) },
    });
    expect(prismaMock.gameHolding.updateMany).not.toHaveBeenCalled();
    expect(prismaMock.member.update).not.toHaveBeenCalled();
    expect(prismaMock.boardGame.update).not.toHaveBeenCalled();
    expect(prismaMock.gameCopy.update).not.toHaveBeenCalled();
  });

  it("goes back to whoever booked when the game came out of a unit", async () => {
    prismaMock.gameHolding.findFirst.mockResolvedValue({
      vereinsmitgliedId: null,
      unitId: "unit-1",
    } as never);
    prismaMock.member.findUnique.mockResolvedValue({
      id: "member-warden",
    } as never);

    await reject();

    expect(prismaMock.gameHolding.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ vereinsmitgliedId: "member-warden" }),
    });
  });

  it.each([
    ["someone else than the receiver", {}, "member-other"],
    ["a confirmed holding", { confirmedAt: new Date() }, ME],
    ["a closed holding", { endedAt: new Date() }, ME],
  ])("refuses %s", async (_name, state, memberId) => {
    prismaMock.gameHolding.findUnique.mockResolvedValue(
      rejected(state) as never,
    );

    await expect(reject(memberId)).rejects.toThrow();
    expect(prismaMock.gameHoldingDispute.create).not.toHaveBeenCalled();
  });
});

describe("ungeklärtes Exemplar (#856)", () => {
  it("rejects every booking while the case is open", async () => {
    prismaMock.gameHolding.findFirst.mockResolvedValue(
      rejected({ vereinsmitgliedId: null, unitId: "unit-1" }) as never,
    );
    prismaMock.storageUnit.findUnique.mockResolvedValue({
      id: "unit-2",
      retiredAt: null,
    } as never);
    prismaMock.gameHoldingDispute.findFirst.mockResolvedValue({
      id: "dispute-1",
    } as never);

    await expect(
      relocateGame({
        gameCopyId: "copy-1",
        toUnitId: "unit-2",
        recordedByMeepleId: "meeple-anna",
      }),
    ).rejects.toThrow("ungeklärt");
    expect(prismaMock.gameHolding.create).not.toHaveBeenCalled();
  });
});
