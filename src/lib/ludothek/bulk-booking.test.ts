import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const closeAndOpen = vi.fn();
vi.mock("@/lib/ludothek/holdings", () => ({ closeAndOpen }));
vi.mock("@/lib/ludothek/holding-settlement", () => ({
  confirmationFor: vi.fn().mockResolvedValue(null),
}));
const requirePermission = vi.fn();
vi.mock("@/lib/auth/action-guards", () => ({
  requireActionPermission: requirePermission,
}));

const { planBulkBooking } = await import("./bulk-booking");
const { bookInBulk, previewBulkBooking } =
  await import("./bulk-booking-actions");

function copy(
  id: string,
  over: {
    status?: string;
    unitId?: string | null;
    disputed?: boolean;
    atEvent?: boolean;
  } = {},
) {
  return {
    id,
    status: over.status ?? "ACTIVE",
    inventoryNumber: null,
    boardGame: { title: id },
    holdings: [
      {
        gameCopyId: id,
        unitId: over.unitId === undefined ? "u-1" : over.unitId,
      },
    ],
    disputes: over.disputed ? [{ id: "d" }] : [],
    eventLoans: over.atEvent ? [{ id: "l" }] : [],
  };
}

const copies = [
  copy("frei"),
  copy("wartung", { status: "MAINTENANCE" }),
  copy("kaputt", { status: "DEINVENTARISED" }),
  copy("ungeklaert", { disputed: true }),
  copy("verliehen", { atEvent: true }),
  copy("unterwegs", { unitId: null }),
  copy("da", { unitId: "u-2" }),
];

beforeEach(() => {
  closeAndOpen.mockReset();
  requirePermission.mockResolvedValue({
    meeple: { id: "me" },
    member: { id: "member-me" },
  });
  prismaMock.gameCopy.findMany.mockResolvedValue(copies as never);
  prismaMock.$transaction.mockImplementation((arg) =>
    (arg as (tx: unknown) => Promise<never>)(prismaMock),
  );
});

describe("planBulkBooking (#1042)", () => {
  it("relocates deinventorised and maintenance copies too", async () => {
    const plan = await planBulkBooking(
      prismaMock as never,
      [],
      "relocate",
      "u-2",
    );

    expect(plan.movable.map((h) => h.gameCopyId)).toEqual([
      "frei",
      "wartung",
      "kaputt",
    ]);
    expect(plan.skipped.map((g) => g.reason)).toEqual([
      "ungeklärt",
      "beim Event verliehen",
      "liegt nicht mehr in einer Einheit",
      "liegt schon dort",
    ]);
  });

  it("does not lend deinventorised copies", async () => {
    const plan = await planBulkBooking(prismaMock as never, [], "borrow");

    expect(plan.skipped).toContainEqual(
      expect.objectContaining({ title: "kaputt", reason: "deinventarisiert" }),
    );
    expect(plan.movable).toHaveLength(3);
  });
});

describe("bookInBulk", () => {
  it("lends to oneself, confirmed", async () => {
    expect(await bookInBulk([], { kind: "borrow" })).toMatchObject({
      success: true,
      bookedIds: expect.any(Array),
    });
    expect(closeAndOpen).toHaveBeenCalledWith(
      prismaMock,
      expect.objectContaining({
        target: { vereinsmitgliedId: "member-me" },
        origin: "LOAN",
        confirmedAt: expect.any(Date),
      }),
    );
  });

  it("books handing out for passing on as no loan, for games:manage", async () => {
    prismaMock.member.findUnique.mockResolvedValue({
      membershipEndsAt: null,
    } as never);

    await bookInBulk([], { kind: "hand-out", memberId: "m", mode: "pass" });

    expect(requirePermission).toHaveBeenCalledWith("games:manage");
    expect(closeAndOpen.mock.calls[0][1]).toMatchObject({ origin: "RETURN" });
  });

  it("books handing out as a loan", async () => {
    prismaMock.member.findUnique.mockResolvedValue({
      membershipEndsAt: null,
    } as never);

    await bookInBulk([], { kind: "hand-out", memberId: "m", mode: "loan" });

    expect(closeAndOpen.mock.calls[0][1]).toMatchObject({ origin: "LOAN" });
  });

  it("refuses a former member and a retired target", async () => {
    prismaMock.member.findUnique.mockResolvedValue({
      membershipEndsAt: new Date("2020-01-01"),
    } as never);
    prismaMock.storageUnit.findUnique.mockResolvedValue({
      retiredAt: new Date(),
    } as never);

    expect(
      await bookInBulk([], { kind: "hand-out", memberId: "m", mode: "loan" }),
    ).toHaveProperty("error");
    expect(
      await bookInBulk([], { kind: "relocate", targetUnitId: "alt" }),
    ).toHaveProperty("error");
    expect(closeAndOpen).not.toHaveBeenCalled();
  });

  it("reports when nothing could be booked", async () => {
    prismaMock.gameCopy.findMany.mockResolvedValue([]);

    expect(await bookInBulk([], { kind: "borrow" })).toEqual({
      error: "Kein Spiel ließ sich buchen.",
    });
  });

  it("previews the counts", async () => {
    expect(await previewBulkBooking([], "borrow")).toMatchObject({
      movableCount: 3,
    });
  });
});
