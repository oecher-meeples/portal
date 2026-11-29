import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { loanWeekday, recordLoan } = await import("./loan-counters");

beforeEach(() => {
  prismaMock.gameCopy.findUnique.mockResolvedValue({
    boardGame: { id: "bg-1", loansByWeekday: [0, 0, 0, 0, 0, 0, 0] },
  } as never);
});

describe("loanWeekday", () => {
  it("uses Europe/Berlin, not UTC", () => {
    // Sa 23:30 UTC = So 00:30 in Berlin (Winterzeit)
    expect(loanWeekday(new Date("2027-01-02T23:30:00Z"))).toBe(0);
    expect(loanWeekday(new Date("2027-01-04T12:00:00Z"))).toBe(1);
  });
});

describe("recordLoan", () => {
  it("increments title and member counters, weekday bucket and lastLoanedAt", async () => {
    const at = new Date("2027-01-06T12:00:00Z"); // Mittwoch
    await recordLoan(prismaMock as never, {
      gameCopyId: "copy-1",
      vereinsmitgliedId: "member-1",
      at,
    });

    expect(prismaMock.boardGame.update).toHaveBeenCalledWith({
      where: { id: "bg-1" },
      data: {
        loanCount: { increment: 1 },
        lastLoanedAt: at,
        loansByWeekday: [0, 0, 0, 1, 0, 0, 0],
      },
    });
    expect(prismaMock.member.update).toHaveBeenCalledWith({
      where: { id: "member-1" },
      data: { loanCount: { increment: 1 } },
    });
  });

  it("does nothing for an unknown copy", async () => {
    prismaMock.gameCopy.findUnique.mockResolvedValue(null as never);
    await recordLoan(prismaMock as never, {
      gameCopyId: "x",
      vereinsmitgliedId: "m",
      at: new Date(),
    });
    expect(prismaMock.boardGame.update).not.toHaveBeenCalled();
  });
});
