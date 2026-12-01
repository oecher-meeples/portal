import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock, prismaTxMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const {
  assignAnonymousHoldings,
  assignableMemberLabel,
  countOpenAnonymousLoans,
} = await import("./anonymous-loans");
const { requireNoteForAnonymous } = await import("./holding-settlement");

const ANON = "member-anon";
const TARGET = "member-tommy";

const holding = (overrides: Record<string, unknown> = {}) => ({
  id: "h-1",
  gameCopyId: "copy-1",
  unitId: null,
  vereinsmitgliedId: ANON,
  origin: "HANDOVER",
  startedAt: new Date("2026-11-01"),
  endedAt: null,
  confirmedAt: new Date("2026-11-01"),
  recordedByMeepleId: "meeple-a",
  note: "An extern weitergegeben: Tommy",
  loanCountedAt: new Date("2026-11-01"),
  ...overrides,
});

beforeEach(() => {
  prismaMock.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(prismaMock) : Promise.all(arg as never),
  );
  prismaMock.member.findFirst.mockResolvedValue({ id: ANON } as never);
  prismaMock.member.findMany.mockResolvedValue([
    {
      id: TARGET,
      firstName: "Tom",
      lastName: "Test",
      email: null,
      meepleId: null,
      resignedAt: null,
      membershipEndsAt: null,
      meeple: null,
    },
  ] as never);
  prismaMock.gameHolding.findMany.mockResolvedValue([holding()] as never);
  prismaMock.gameHolding.updateMany.mockResolvedValue({ count: 1 } as never);
  prismaMock.gameCopy.findUnique.mockResolvedValue({
    boardGame: { id: "bg-1", loansByWeekday: [], lastLoanedAt: null },
  } as never);
});

const assign = (memberId = TARGET) =>
  assignAnonymousHoldings({ holdingIds: ["h-1"], memberId });

describe("assignAnonymousHoldings (#854)", () => {
  it("corrects the same holding without a new history entry", async () => {
    await assign();

    expect(prismaMock.gameHolding.update).toHaveBeenCalledWith({
      where: { id: "h-1" },
      data: { vereinsmitgliedId: TARGET, confirmedAt: expect.any(Date) },
    });
    expect(prismaMock.gameHolding.create).not.toHaveBeenCalled();
    expect(prismaMock.gameCopy.update).not.toHaveBeenCalled();
  });

  it("moves an already counted loan, leaving the game's counters alone", async () => {
    await assign();

    expect(prismaMock.member.updateMany).toHaveBeenCalledWith({
      where: { id: ANON, loanCount: { gt: 0 } },
      data: { loanCount: { decrement: 1 } },
    });
    expect(prismaMock.member.update).toHaveBeenCalledWith({
      where: { id: TARGET },
      data: { loanCount: { increment: 1 } },
    });
    expect(prismaMock.boardGame.update).not.toHaveBeenCalled();
  });

  it("counts a still uncounted loan once, for the assigned member", async () => {
    prismaMock.gameHolding.findMany.mockResolvedValue([
      holding({ loanCountedAt: null, confirmedAt: null }),
    ] as never);

    await assign();

    expect(prismaMock.member.updateMany).not.toHaveBeenCalled();
    expect(prismaMock.member.update).toHaveBeenCalledTimes(1);
    expect(prismaMock.boardGame.update).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the collective account itself", ANON],
    ["an unknown or departed member", "member-gone"],
  ])("rejects %s as target", async (_name, memberId) => {
    await expect(assign(memberId)).rejects.toThrow();
    expect(prismaMock.gameHolding.update).not.toHaveBeenCalled();
  });

  it("rejects when a booking is no longer with the collective account", async () => {
    prismaMock.gameHolding.findMany.mockResolvedValue([] as never);

    await expect(assign()).rejects.toThrow("inzwischen geändert");
  });
});

describe("Sammelkonto nie ohne Notiz (#854)", () => {
  const anonymousAccount = {
    meeple: {
      displayName: "Anonymer Meeple",
      neonAuthUserId: null,
      anonymizedAt: null,
    },
  };

  it("rejects a booking without a note", async () => {
    prismaMock.member.findUnique.mockResolvedValue(anonymousAccount as never);

    await expect(
      requireNoteForAnonymous(prismaTxMock, ANON, "  "),
    ).rejects.toThrow("Sammelkonto");
  });

  it.each([
    ["with a note", anonymousAccount, "Tommy"],
    ["to a real member without one", { meeple: null }, null],
  ])("allows a booking %s", async (_name, account, note) => {
    prismaMock.member.findUnique.mockResolvedValue(account as never);

    await expect(
      requireNoteForAnonymous(prismaTxMock, "member-x", note),
    ).resolves.toBeUndefined();
  });
});

describe("Zählung und Auswahltext", () => {
  it("counts only open bookings with a note", async () => {
    prismaMock.gameHolding.count.mockResolvedValue(2);

    expect(await countOpenAnonymousLoans()).toBe(2);
    expect(prismaMock.gameHolding.count).toHaveBeenCalledWith({
      where: { vereinsmitgliedId: ANON, endedAt: null, note: { not: null } },
    });
  });

  it.each([
    [{ displayName: "tommy" }, "Tom Test (tommy)"],
    [null, "Tom Test"],
  ])("labels a member as Vorname Nachname (Nickname)", (meeple, expected) => {
    expect(
      assignableMemberLabel({
        firstName: "Tom",
        lastName: "Test",
        email: null,
        meeple,
      }),
    ).toBe(expected);
  });
});
