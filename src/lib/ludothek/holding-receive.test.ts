import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { receiveGame } = await import("./holding-receive");

const ME = "member-me";
const MEEPLE_ME = "meeple-me";

function holding(overrides: Record<string, unknown> = {}) {
  return {
    id: "holding-1",
    gameCopyId: "copy-1",
    unitId: null,
    vereinsmitgliedId: ME,
    origin: "HANDOVER",
    startedAt: new Date("2026-11-01"),
    endedAt: null,
    confirmedAt: null,
    recordedByMeepleId: "meeple-other",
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

const receive = (mode: "loan" | "pass") =>
  receiveGame({
    gameCopyId: "copy-1",
    memberId: ME,
    recordedByMeepleId: MEEPLE_ME,
    mode,
  });

/** Wie oft eine Ausleihe in die Zähler eingegangen ist. */
const countedLoans = () => prismaMock.member.update.mock.calls.length;

beforeEach(() => {
  prismaMock.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(prismaMock) : Promise.all(arg as never),
  );
  prismaMock.gameCopy.findUnique.mockResolvedValue({
    id: "copy-1",
    status: "ACTIVE",
    boardGame: { id: "bg-1", loansByWeekday: [], lastLoanedAt: null },
  } as never);
  prismaMock.member.findUnique.mockResolvedValue({
    meepleId: MEEPLE_ME,
  } as never);
  prismaMock.gameHolding.updateMany.mockResolvedValue({ count: 1 } as never);
  prismaMock.gameHolding.update.mockResolvedValue(holding() as never);
  prismaMock.gameHolding.create.mockImplementation(((args: {
    data: Record<string, unknown>;
  }) => Promise.resolve(holding({ id: "holding-2", ...args.data }))) as never);
});

describe("receiveGame — Überschreiben eines unbestätigten Eintrags (#852)", () => {
  it("turns an unconfirmed loan into a pass without counting it", async () => {
    open();

    const { decision } = await receive("pass");

    expect(decision).toBe("override");
    expect(prismaMock.gameHolding.update).toHaveBeenCalledWith({
      where: { id: "holding-1" },
      data: { origin: "RETURN", confirmedAt: expect.any(Date) },
    });
    expect(prismaMock.gameHolding.create).not.toHaveBeenCalled();
    expect(prismaMock.gameCopy.update).not.toHaveBeenCalled();
    expect(countedLoans()).toBe(0);
  });

  it("turns an unconfirmed pass into a loan, counted exactly once", async () => {
    open({ origin: "RETURN" });

    await receive("loan");

    expect(prismaMock.gameHolding.update).toHaveBeenCalledWith({
      where: { id: "holding-1" },
      data: { origin: "HANDOVER", confirmedAt: expect.any(Date) },
    });
    expect(prismaMock.gameCopy.update).toHaveBeenCalledWith({
      where: { id: "copy-1" },
      data: { needsCompletenessCheck: true },
    });
    expect(countedLoans()).toBe(1);
  });

  it("does not count a loan again that was counted before the switch", async () => {
    open({ loanCountedAt: new Date("2026-11-01") });

    await receive("loan");

    expect(countedLoans()).toBe(0);
  });
});

describe("receiveGame — Ausleihen, obwohl das Spiel schon bei mir liegt", () => {
  it("books an additional confirmed loan and counts it once", async () => {
    open({ origin: "RETURN", confirmedAt: new Date() });

    const { decision } = await receive("loan");

    expect(decision).toBe("take-over-return");
    expect(prismaMock.gameHolding.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        origin: "HANDOVER",
        vereinsmitgliedId: ME,
        confirmedAt: expect.any(Date),
      }),
    });
    expect(countedLoans()).toBe(1);
  });

  it.each([
    ["my confirmed loan, chosen as pass", { confirmedAt: new Date() }, "pass"],
    [
      "my confirmed pass, chosen as pass",
      { origin: "RETURN", confirmedAt: new Date() },
      "pass",
    ],
  ] as const)("changes nothing for %s", async (_name, state, mode) => {
    open(state);

    const { decision } = await receive(mode);

    expect(decision).toBe("already-mine");
    expect(prismaMock.gameHolding.update).not.toHaveBeenCalled();
    expect(prismaMock.gameHolding.create).not.toHaveBeenCalled();
  });

  it("books nothing for a pass out of a storage unit", async () => {
    open({ vereinsmitgliedId: null, unitId: "unit-1", origin: "INITIAL" });

    const { decision } = await receive("pass");

    expect(decision).toBe("from-unit");
    expect(prismaMock.gameHolding.create).not.toHaveBeenCalled();
  });
});
