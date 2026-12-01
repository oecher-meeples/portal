import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { borrowGame, confirmHolding, handOverGame, relocateGame, returnGame } =
  await import("./holdings");
const { confirmByAction } = await import("./holding-settlement");
const { prismaTxMock } = await import("@/lib/__mocks__/prisma");

const HOLDER_MEEPLE = "meeple-holder";
const OTHER_MEEPLE = "meeple-other";
const HOLDER = "member-holder";

function holding(overrides: Record<string, unknown> = {}) {
  return {
    id: "holding-1",
    gameCopyId: "copy-1",
    unitId: null,
    vereinsmitgliedId: HOLDER,
    origin: "HANDOVER",
    startedAt: new Date("2026-11-01"),
    endedAt: null,
    confirmedAt: null,
    recordedByMeepleId: OTHER_MEEPLE,
    note: null,
    loanCountedAt: null,
    ...overrides,
  };
}

function open(overrides: Record<string, unknown> = {}) {
  prismaMock.gameHolding.findFirst.mockResolvedValue(
    holding(overrides) as never,
  );
}

function gamesManager(isManager: boolean) {
  prismaMock.meeple.findUnique.mockResolvedValue({
    neonAuthUserId: "user-1",
  } as never);
  prismaMock.rolePermission.count.mockResolvedValue(
    (isManager ? 1 : 0) as never,
  );
}

const countedMembers = () =>
  prismaMock.member.update.mock.calls.map((call) => call[0].where.id);

const endedPrevious = () =>
  prismaMock.gameHolding.update.mock.calls[0][0].data as {
    confirmedAt?: Date;
  };

beforeEach(() => {
  prismaMock.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(prismaMock) : Promise.all(arg as never),
  );
  prismaMock.gameCopy.findUnique.mockResolvedValue({
    id: "copy-1",
    status: "ACTIVE",
    boardGame: { id: "bg-1", loansByWeekday: [], lastLoanedAt: null },
  } as never);
  prismaMock.storageUnit.findUnique.mockResolvedValue({
    id: "unit-1",
    retiredAt: null,
  } as never);
  prismaMock.member.findUnique.mockResolvedValue({
    meepleId: HOLDER_MEEPLE,
  } as never);
  prismaMock.gameHolding.updateMany.mockResolvedValue({ count: 1 } as never);
  prismaMock.gameHolding.update.mockResolvedValue({} as never);
  prismaMock.gameHolding.create.mockImplementation(((args: {
    data: Record<string, unknown>;
  }) => Promise.resolve(holding({ id: "holding-2", ...args.data }))) as never);
  gamesManager(false);
});

describe("eine Ausleihe zählt erst bestätigt (ADR-0019)", () => {
  it("does not count an unconfirmed handover but marks the copy", async () => {
    open({ confirmedAt: new Date(), loanCountedAt: new Date() });

    await handOverGame({
      gameCopyId: "copy-1",
      toVereinsmitgliedId: "member-new",
      recordedByMeepleId: HOLDER_MEEPLE,
      isSelf: false,
    });

    expect(countedMembers()).toEqual([]);
    expect(prismaMock.gameCopy.update).toHaveBeenCalledWith({
      where: { id: "copy-1" },
      data: { needsCompletenessCheck: true },
    });
  });

  it("counts it on confirmation", async () => {
    prismaMock.gameHolding.findUnique.mockResolvedValue(holding() as never);

    await confirmHolding({
      holdingId: "holding-1",
      confirmingVereinsmitgliedId: HOLDER,
    });

    expect(countedMembers()).toEqual([HOLDER]);
  });

  it("counts it when it ends without ever being confirmed", async () => {
    open();

    await returnGame({
      gameCopyId: "copy-1",
      toUnitId: "unit-1",
      recordedByMeepleId: OTHER_MEEPLE,
    });

    expect(countedMembers()).toEqual([HOLDER]);
    expect(endedPrevious().confirmedAt).toBeUndefined();
  });

  it("does not count twice when another step claimed it first", async () => {
    open();
    prismaMock.gameHolding.updateMany.mockResolvedValue({ count: 0 } as never);

    await returnGame({
      gameCopyId: "copy-1",
      toUnitId: "unit-1",
      recordedByMeepleId: OTHER_MEEPLE,
    });

    expect(countedMembers()).toEqual([]);
  });
});

describe("implizite Bestätigung durch eine Folgeaktion (#848)", () => {
  const passOn = (recordedByMeepleId: string) =>
    handOverGame({
      gameCopyId: "copy-1",
      toVereinsmitgliedId: "member-new",
      recordedByMeepleId,
      isSelf: false,
    });

  it("confirms my receipt when I pass the game on, counted once", async () => {
    open();

    await passOn(HOLDER_MEEPLE);

    expect(endedPrevious().confirmedAt).toBeInstanceOf(Date);
    expect(countedMembers()).toEqual([HOLDER]);
  });

  it("confirms it when I store the game away", async () => {
    open();

    await returnGame({
      gameCopyId: "copy-1",
      toUnitId: "unit-1",
      recordedByMeepleId: HOLDER_MEEPLE,
    });

    expect(endedPrevious().confirmedAt).toBeInstanceOf(Date);
  });

  it("leaves a foreign receipt unconfirmed without games:manage", async () => {
    open();

    await passOn(OTHER_MEEPLE);

    expect(endedPrevious().confirmedAt).toBeUndefined();
  });

  it("lets the Spielewart's action confirm a foreign receipt", async () => {
    open();
    gamesManager(true);

    await passOn(OTHER_MEEPLE);

    expect(endedPrevious().confirmedAt).toBeInstanceOf(Date);
  });

  it("confirms on a check without counting a pass", async () => {
    open({ origin: "RETURN" });

    await confirmByAction(prismaTxMock, "copy-1", HOLDER_MEEPLE);

    expect(prismaMock.gameHolding.update).toHaveBeenCalledWith({
      where: { id: "holding-1" },
      data: { confirmedAt: expect.any(Date) },
    });
    expect(countedMembers()).toEqual([]);
  });
});

describe("Spielewart und Prüfmarkierung (#852)", () => {
  it("confirms a pass the Spielewart books for someone else", async () => {
    open({ confirmedAt: new Date() });
    gamesManager(true);

    await returnGame({
      gameCopyId: "copy-1",
      toVereinsmitgliedId: "member-new",
      recordedByMeepleId: OTHER_MEEPLE,
    });

    expect(prismaMock.gameHolding.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ confirmedAt: expect.any(Date) }),
    });
    expect(prismaMock.gameCopy.update).not.toHaveBeenCalled();
  });

  it("marks a borrow for a check but not a relocation", async () => {
    open({ vereinsmitgliedId: null, unitId: "unit-1", origin: "INITIAL" });

    await relocateGame({
      gameCopyId: "copy-1",
      toUnitId: "unit-1",
      recordedByMeepleId: OTHER_MEEPLE,
    });
    expect(prismaMock.gameCopy.update).not.toHaveBeenCalled();

    await borrowGame({
      gameCopyId: "copy-1",
      vereinsmitgliedId: HOLDER,
      recordedByMeepleId: HOLDER_MEEPLE,
      isSelf: true,
    });
    expect(prismaMock.gameCopy.update).toHaveBeenCalledTimes(1);
  });
});
