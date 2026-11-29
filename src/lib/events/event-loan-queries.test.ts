import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const {
  loadReturnDurationsByTitle,
  loadEventLoansForEvent,
  predictOpenLoanReturns,
} = await import("./event-loan-queries");

const MIN = 60_000;
const t0 = new Date("2027-05-10T10:00:00Z");
const after = (m: number) => new Date(t0.getTime() + m * MIN);

beforeEach(() => vi.clearAllMocks());

describe("loadReturnDurationsByTitle (#723)", () => {
  it("groups closed durations per title across events", async () => {
    prismaMock.eventLoan.findMany.mockResolvedValue([
      { boardGameId: "a", issuedAt: t0, returnedAt: after(30) },
      { boardGameId: "a", issuedAt: t0, returnedAt: after(50) },
      { boardGameId: "b", issuedAt: t0, returnedAt: after(10) },
    ] as never);

    const result = await loadReturnDurationsByTitle(["a", "b"]);

    expect(result.get("a")).toEqual([30 * MIN, 50 * MIN]);
    expect(result.get("b")).toEqual([10 * MIN]);
    expect(prismaMock.eventLoan.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { boardGameId: { in: ["a", "b"] }, returnedAt: { not: null } },
      }),
    );
  });

  it("skips the query without titles", async () => {
    expect((await loadReturnDurationsByTitle([])).size).toBe(0);
    expect(prismaMock.eventLoan.findMany).not.toHaveBeenCalled();
  });
});

describe("predictOpenLoanReturns (#723)", () => {
  it("predicts only for titles with at least two predecessors", async () => {
    prismaMock.eventLoan.findMany.mockResolvedValue([
      { boardGameId: "a", issuedAt: t0, returnedAt: after(30) },
      { boardGameId: "a", issuedAt: t0, returnedAt: after(50) },
      { boardGameId: "b", issuedAt: t0, returnedAt: after(30) },
    ] as never);

    const result = await predictOpenLoanReturns([
      { id: "l1", boardGameId: "a", issuedAt: after(100) },
      { id: "l2", boardGameId: "b", issuedAt: after(100) },
    ]);

    expect(result.get("l1")).toEqual(after(140));
    expect(result.get("l2")).toBeNull();
  });
});

describe("loadEventLoansForEvent (#723)", () => {
  it("maps rows with copy labels for club and private copies", async () => {
    const base = {
      boardGameId: "a",
      issuedAt: t0,
      returnedAt: null,
      boardGame: { title: "Catan", imageUrl: null },
      issuedBy: { displayName: "Lea" },
      returnedBy: null,
    };
    prismaMock.eventLoan.findMany.mockResolvedValue([
      {
        ...base,
        id: "l1",
        gameCopy: { inventoryNumber: 7 },
        privateEntry: null,
      },
      {
        ...base,
        id: "l2",
        gameCopy: null,
        privateEntry: {
          privateInventoryNumber: 3,
          meeple: { displayName: "Tom" },
        },
      },
      { ...base, id: "l3", gameCopy: null, privateEntry: null },
    ] as never);

    const rows = await loadEventLoansForEvent("event-1");

    expect(rows.map((r) => r.copyLabel)).toEqual([
      "Verein #7",
      "Tom · pinv-3",
      null,
    ]);
    expect(rows[0]).toMatchObject({ title: "Catan", issuedByName: "Lea" });
  });
});
