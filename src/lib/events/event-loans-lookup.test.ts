import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
const getPresentGameCopyIdsMock = vi.fn();
vi.mock("@/lib/events/guest-area", () => ({
  getPresentGameCopyIds: (...args: unknown[]) =>
    getPresentGameCopyIdsMock(...args),
}));

const {
  resolveEventLoanCode,
  findIssueCandidates,
  findOpenLoansForTitle,
  listEventLoanTitleOptions,
} = await import("./event-loans-lookup");

beforeEach(() => {
  vi.clearAllMocks();
});

describe("resolveEventLoanCode (#721)", () => {
  it("resolves a club inventory short ID to the copy", async () => {
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      id: "copy-1",
      boardGameId: "bg-1",
    } as never);

    expect(await resolveEventLoanCode("inv-12")).toEqual({
      kind: "copy",
      gameCopyId: "copy-1",
      boardGameId: "bg-1",
    });
    expect(prismaMock.gameCopy.findUnique).toHaveBeenCalledWith({
      where: { inventoryNumber: 12 },
      select: { id: true, boardGameId: true },
    });
  });

  it.each([
    "https://short.oecher-meeples.org/inv-42",
    "https://short.oecher-meeples.org/id/inv-42",
  ])("resolves the scanned link %s to the copy", async (raw) => {
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      id: "copy-42",
      boardGameId: "bg-1",
    } as never);

    expect((await resolveEventLoanCode(raw)).kind).toBe("copy");
    expect(prismaMock.gameCopy.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { inventoryNumber: 42 } }),
    );
  });

  it("resolves a bare number as club inventory number", async () => {
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      id: "copy-1",
      boardGameId: "bg-1",
    } as never);

    expect((await resolveEventLoanCode("12")).kind).toBe("copy");
  });

  it.each(["pinv-7", "PINV7"])("resolves %s to a private copy", async (raw) => {
    prismaMock.privateGameCollectionEntry.findUnique.mockResolvedValue({
      id: "entry-1",
      boardGameId: "bg-2",
    } as never);

    expect(await resolveEventLoanCode(raw)).toEqual({
      kind: "private",
      privateEntryId: "entry-1",
      boardGameId: "bg-2",
    });
    expect(
      prismaMock.privateGameCollectionEntry.findUnique,
    ).toHaveBeenCalledWith(
      expect.objectContaining({ where: { privateInventoryNumber: 7 } }),
    );
  });

  it("resolves an EAN to the title", async () => {
    prismaMock.boardGame.findFirst.mockResolvedValue({ id: "bg-3" } as never);

    expect(await resolveEventLoanCode("4006381333931")).toEqual({
      kind: "title",
      boardGameId: "bg-3",
    });
  });

  it("returns unknown for unmatched codes", async () => {
    prismaMock.boardGame.findFirst.mockResolvedValue(null);
    prismaMock.privateGameCollectionEntry.findUnique.mockResolvedValue(null);

    expect(await resolveEventLoanCode("4006381333931")).toEqual({
      kind: "unknown",
    });
    expect(await resolveEventLoanCode("pinv-99")).toEqual({ kind: "unknown" });
    expect(await resolveEventLoanCode("hallo")).toEqual({ kind: "unknown" });
  });
});

describe("findIssueCandidates (#721)", () => {
  beforeEach(() => {
    getPresentGameCopyIdsMock.mockResolvedValue(new Set(["c1", "c2"]));
    prismaMock.gameCopy.findMany.mockResolvedValue([
      { id: "c1", inventoryNumber: 1 },
      { id: "c2", inventoryNumber: 2 },
    ] as never);
    prismaMock.eventLoan.findMany.mockResolvedValue([
      { gameCopyId: "c2" },
    ] as never);
    prismaMock.privateEventLoan.findMany.mockResolvedValue([
      { ownerMeepleId: "o1" },
    ] as never);
    prismaMock.privateGameCollectionEntry.findMany.mockResolvedValue([
      {
        id: "e1",
        privateInventoryNumber: 5,
        meeple: { displayName: "Lea" },
      },
    ] as never);
  });

  it("lists free club copies in the room plus offered private copies", async () => {
    expect(await findIssueCandidates("event-1", "bg-1")).toEqual([
      { kind: "club", gameCopyId: "c1", inventoryNumber: 1 },
      {
        kind: "private",
        privateEntryId: "e1",
        ownerName: "Lea",
        inventoryLabel: "pinv-5",
      },
    ]);
  });

  it("lists only private copies with privateOnly", async () => {
    const result = await findIssueCandidates("event-1", "bg-1", {
      privateOnly: true,
    });

    expect(result.map((c) => c.kind)).toEqual(["private"]);
    expect(getPresentGameCopyIdsMock).not.toHaveBeenCalled();
  });

  it("excludes private copies with an open loan", async () => {
    await findIssueCandidates("event-1", "bg-1");

    expect(prismaMock.privateGameCollectionEntry.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          eventLoans: { none: { returnedAt: null } },
        }),
      }),
    );
  });
});

describe("findOpenLoansForTitle (#721)", () => {
  it("maps club and private open loans", async () => {
    const issuedAt = new Date("2027-05-10T10:00:00Z");
    prismaMock.eventLoan.findMany.mockResolvedValue([
      {
        id: "l1",
        issuedAt,
        gameCopy: { id: "c1", inventoryNumber: 3 },
        privateEntry: null,
      },
      {
        id: "l2",
        issuedAt,
        gameCopy: null,
        privateEntry: {
          id: "e1",
          privateInventoryNumber: 9,
          meeple: { displayName: "Lea" },
        },
      },
    ] as never);

    expect(await findOpenLoansForTitle("event-1", "bg-1")).toEqual([
      {
        loanId: "l1",
        issuedAt,
        target: { kind: "club", gameCopyId: "c1", inventoryNumber: 3 },
      },
      {
        loanId: "l2",
        issuedAt,
        target: {
          kind: "private",
          privateEntryId: "e1",
          ownerName: "Lea",
          inventoryLabel: "pinv-9",
        },
      },
    ]);
  });
});

describe("listEventLoanTitleOptions (#721)", () => {
  it("offers titles of copies in the room and of offered private copies", async () => {
    getPresentGameCopyIdsMock.mockResolvedValue(new Set(["c1"]));
    prismaMock.privateEventLoan.findMany.mockResolvedValue([
      { boardGameId: "bg-2" },
    ] as never);
    prismaMock.gameCopy.findMany.mockResolvedValue([
      { boardGameId: "bg-1" },
    ] as never);
    prismaMock.boardGame.findMany.mockResolvedValue([
      { id: "bg-1", title: "Azul" },
      { id: "bg-2", title: "Catan" },
    ] as never);

    expect(await listEventLoanTitleOptions("event-1")).toEqual([
      { id: "bg-1", label: "Azul" },
      { id: "bg-2", label: "Catan" },
    ]);
    expect(prismaMock.boardGame.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ["bg-1", "bg-2"] } },
      }),
    );
  });
});
