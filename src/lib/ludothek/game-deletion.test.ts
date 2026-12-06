import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockPermissionKeys, prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
const revalidatePathMock = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
  unstable_rethrow: vi.fn(),
}));
const getCurrentUserMock = vi.fn();
vi.mock("@/lib/auth/server", () => ({ getCurrentUser: getCurrentUserMock }));
vi.mock("@/lib/auth/action-guards", async () =>
  (await import("@/lib/__mocks__/action-guards")).currentUserGuards(),
);

const {
  deleteBoardGame,
  deleteGameCopy,
  deleteGameHolding,
  previewBoardGameDeletion,
  previewGameCopyDeletion,
} = await import("./game-deletion");

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentUserMock.mockResolvedValue({ id: "user-1" });
  prismaMock.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(prismaMock) : Promise.all(arg as never),
  );
  prismaMock.gameHolding.count.mockResolvedValue(4);
  prismaMock.gameCopyCheck.count.mockResolvedValue(2);
  prismaMock.eventLoan.count.mockResolvedValue(1);
});

const COPY = {
  inventoryNumber: 42,
  boardGame: { title: "Arche Nova", slug: "arche-nova" },
};

describe("Notfall-Löschung — Rechte (#796)", () => {
  it.each([
    ["games:manage only", ["games:manage"]],
    ["admin:access only", ["admin:access"]],
    ["neither", []],
  ])("refuses with %s and touches nothing", async (_name, keys) => {
    mockPermissionKeys(keys);

    expect(await deleteGameCopy("copy-1")).toEqual({
      error: "Keine Berechtigung.",
    });
    expect(await deleteBoardGame("game-1")).toEqual({
      error: "Keine Berechtigung.",
    });
    expect(await previewGameCopyDeletion("copy-1")).toEqual({
      error: "Keine Berechtigung.",
    });
    expect(prismaMock.gameDeletionLog.create).not.toHaveBeenCalled();
    expect(prismaMock.gameCopy.delete).not.toHaveBeenCalled();
    expect(prismaMock.boardGame.delete).not.toHaveBeenCalled();
  });
});

describe("deleteGameCopy (#796)", () => {
  it("writes the audit entry with a snapshot and deletes the copy in one transaction", async () => {
    mockPermissionKeys("all");
    prismaMock.gameCopy.findUnique.mockResolvedValue(COPY as never);

    const result = await deleteGameCopy("copy-1");

    expect(result).toEqual({ success: true });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(prismaMock.gameDeletionLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        kind: "COPY",
        title: "Arche Nova",
        inventoryNumber: 42,
        copiesCount: 1,
        holdingsCount: 4,
        checksCount: 2,
        eventLoansCount: 1,
      }),
    });
    expect(prismaMock.gameCopy.delete).toHaveBeenCalledWith({
      where: { id: "copy-1" },
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/ludothek/arche-nova");
  });

  it("reports an unknown copy without deleting anything", async () => {
    mockPermissionKeys("all");
    prismaMock.gameCopy.findUnique.mockResolvedValue(null);

    expect(await deleteGameCopy("missing")).toEqual({
      error: "Exemplar nicht gefunden.",
    });
    expect(prismaMock.gameCopy.delete).not.toHaveBeenCalled();
  });
});

describe("deleteBoardGame (#796)", () => {
  const GAME = {
    title: "Arche Nova",
    slug: "arche-nova",
    copies: [{ id: "c1" }, { id: "c2" }, { id: "c3" }],
    _count: { privateCollectionEntries: 0 },
  };

  it("deletes all copies first, then the title, and logs the counts", async () => {
    mockPermissionKeys("all");
    prismaMock.boardGame.findUnique.mockResolvedValue(GAME as never);
    const order: string[] = [];
    prismaMock.gameDeletionLog.create.mockImplementation((async () => {
      order.push("log");
    }) as never);
    prismaMock.gameCopy.deleteMany.mockImplementation((async () => {
      order.push("copies");
    }) as never);
    prismaMock.boardGame.delete.mockImplementation((async () => {
      order.push("title");
    }) as never);

    const result = await deleteBoardGame("game-1");

    expect(result).toEqual({ success: true });
    expect(order).toEqual(["log", "copies", "title"]);
    expect(prismaMock.gameDeletionLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        kind: "TITLE",
        title: "Arche Nova",
        copiesCount: 3,
      }),
    });
    expect(prismaMock.gameCopy.deleteMany).toHaveBeenCalledWith({
      where: { boardGameId: "game-1" },
    });
  });

  it("refuses a title that is in private collections", async () => {
    mockPermissionKeys("all");
    prismaMock.boardGame.findUnique.mockResolvedValue({
      ...GAME,
      _count: { privateCollectionEntries: 2 },
    } as never);

    const result = await deleteBoardGame("game-1");

    expect(result).toEqual({
      error: expect.stringContaining("2 privaten Sammlungen"),
    });
    expect(prismaMock.gameCopy.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.boardGame.delete).not.toHaveBeenCalled();
  });
});

describe("Vorschau der Folgen (#796)", () => {
  it("counts holdings, checks and event loans of a copy", async () => {
    mockPermissionKeys("all");
    prismaMock.gameCopy.findUnique.mockResolvedValue(COPY as never);

    expect(await previewGameCopyDeletion("copy-1")).toEqual({
      title: "Arche Nova",
      copies: 1,
      holdings: 4,
      checks: 2,
      eventLoans: 1,
      privateEntries: 0,
    });
  });

  it("counts the copies and private entries of a title", async () => {
    mockPermissionKeys("all");
    prismaMock.boardGame.findUnique.mockResolvedValue({
      title: "Arche Nova",
      copies: [{ id: "c1" }, { id: "c2" }],
      _count: { privateCollectionEntries: 1 },
    } as never);

    expect(await previewBoardGameDeletion("game-1")).toMatchObject({
      copies: 2,
      privateEntries: 1,
    });
  });
});

describe("deleteGameHolding — Aufenthalt löschen", () => {
  const HOLDING = {
    gameCopyId: "copy-1",
    startedAt: new Date("2026-12-01"),
    endedAt: null,
    gameCopy: COPY,
  };

  it("refuses without admin:access", async () => {
    mockPermissionKeys(["games:manage"]);
    expect(await deleteGameHolding("h1")).toEqual({
      error: "Keine Berechtigung.",
    });
    expect(prismaMock.gameHolding.delete).not.toHaveBeenCalled();
  });

  it("logs, deletes and reopens the previous holding when the current one goes", async () => {
    mockPermissionKeys("all");
    prismaMock.gameHolding.findUnique.mockResolvedValue(HOLDING as never);
    prismaMock.gameHolding.findFirst.mockResolvedValue({ id: "h0" } as never);

    expect(await deleteGameHolding("h1")).toEqual({ success: true });
    expect(prismaMock.gameDeletionLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        kind: "HOLDING",
        inventoryNumber: 42,
        holdingsCount: 1,
      }),
    });
    expect(prismaMock.gameHolding.delete).toHaveBeenCalledWith({
      where: { id: "h1" },
    });
    expect(prismaMock.gameHolding.update).toHaveBeenCalledWith({
      where: { id: "h0" },
      data: { endedAt: null },
    });
  });

  it("leaves other holdings alone when a closed one goes", async () => {
    mockPermissionKeys("all");
    prismaMock.gameHolding.findUnique.mockResolvedValue({
      ...HOLDING,
      endedAt: new Date("2026-12-02"),
    } as never);

    expect(await deleteGameHolding("h1")).toEqual({ success: true });
    expect(prismaMock.gameHolding.update).not.toHaveBeenCalled();
  });
});
