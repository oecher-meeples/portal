import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { handOverToExternal, rebookHoldingToMember } =
  await import("./holdings-external");
const { HoldingConflictError } = await import("./errors");

const GAME_ID = "game-1";
const MEEPLE_A = "meeple-a";
const MEMBER_A = "member-a";
const ANONYMER_MEEPLE_MEMBER = "member-anonym";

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
  prismaMock.gameHolding.update.mockResolvedValue({} as never);
  prismaMock.gameHolding.create.mockResolvedValue({} as never);
});

describe("handOverToExternal (#333b)", () => {
  it("closes the acting Member's holding and opens one on the collective account, immediately confirmed", async () => {
    prismaMock.gameHolding.findFirst.mockResolvedValue(
      openHolding({ vereinsmitgliedId: MEMBER_A }) as never,
    );

    await handOverToExternal({
      gameCopyId: GAME_ID,
      externalName: "  Erika Musterfrau  ",
      anonymerMeepleVereinsmitgliedId: ANONYMER_MEEPLE_MEMBER,
      recordedByMeepleId: MEEPLE_A,
    });

    expect(prismaMock.gameHolding.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        vereinsmitgliedId: ANONYMER_MEEPLE_MEMBER,
        origin: "HANDOVER",
        confirmedAt: expect.any(Date),
        note: "An extern weitergegeben: Erika Musterfrau",
      }),
    });
  });

  it("rejects an empty name", async () => {
    await expect(
      handOverToExternal({
        gameCopyId: GAME_ID,
        externalName: "   ",
        anonymerMeepleVereinsmitgliedId: ANONYMER_MEEPLE_MEMBER,
        recordedByMeepleId: MEEPLE_A,
      }),
    ).rejects.toThrow(HoldingConflictError);
  });

  it("rejects handing over a game that is currently in a unit", async () => {
    prismaMock.gameHolding.findFirst.mockResolvedValue(
      openHolding({ unitId: "unit-1" }) as never,
    );

    await expect(
      handOverToExternal({
        gameCopyId: GAME_ID,
        externalName: "Erika Musterfrau",
        anonymerMeepleVereinsmitgliedId: ANONYMER_MEEPLE_MEMBER,
        recordedByMeepleId: MEEPLE_A,
      }),
    ).rejects.toThrow(HoldingConflictError);
  });
});

describe("rebookHoldingToMember (Spielewart-Umbuchen)", () => {
  it("moves the holding onto the given Member, immediately confirmed", async () => {
    prismaMock.gameHolding.findFirst.mockResolvedValue(
      openHolding({ vereinsmitgliedId: ANONYMER_MEEPLE_MEMBER }) as never,
    );

    await rebookHoldingToMember({
      gameCopyId: GAME_ID,
      toVereinsmitgliedId: MEMBER_A,
      recordedByMeepleId: MEEPLE_A,
    });

    expect(prismaMock.gameHolding.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        vereinsmitgliedId: MEMBER_A,
        origin: "HANDOVER",
        confirmedAt: expect.any(Date),
      }),
    });
  });

  it("rejects rebooking a holding that is currently in a unit", async () => {
    prismaMock.gameHolding.findFirst.mockResolvedValue(
      openHolding({ unitId: "unit-1" }) as never,
    );

    await expect(
      rebookHoldingToMember({
        gameCopyId: GAME_ID,
        toVereinsmitgliedId: MEMBER_A,
        recordedByMeepleId: MEEPLE_A,
      }),
    ).rejects.toThrow(HoldingConflictError);
  });
});
