import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockPermissionKeys, prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const getCurrentUserMock = vi.fn();
vi.mock("@/lib/auth/server", () => ({ getCurrentUser: getCurrentUserMock }));

const ensureMeepleMock = vi.fn();
vi.mock("@/lib/members/meeples", async () => {
  const actual = await vi.importActual<typeof import("@/lib/members/meeples")>(
    "@/lib/members/meeples",
  );
  return { ...actual, ensureMeeple: ensureMeepleMock };
});

const {
  createGameCopy,
  updateGameCopy,
  deinventoriseGameCopy,
  requestCompletenessCheck,
  markUnitForCompletenessCheck,
  getSuggestedInventoryNumber,
} = await import("./game-copies");

beforeEach(() => {
  ensureMeepleMock.mockResolvedValue({ id: "meeple-1" });
  prismaMock.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(prismaMock) : Promise.all(arg as never),
  );
  prismaMock.storageUnit.upsert.mockResolvedValue({
    id: "unit-unsortiert",
  } as never);
  prismaMock.gameHolding.create.mockResolvedValue({} as never);
  prismaMock.gameCopy.findFirst.mockResolvedValue(null);
});

describe("createGameCopy", () => {
  it("rejects when the user lacks the games:manage permission", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys([]);

    const result = await createGameCopy("game-1");

    expect(result).toEqual({ error: "Keine Berechtigung." });
    expect(prismaMock.gameCopy.create).not.toHaveBeenCalled();
  });

  it("rejects when the title does not exist", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.boardGame.findUnique.mockResolvedValue(null);

    const result = await createGameCopy("game-x");

    expect(result).toEqual({ error: "Titel wurde nicht gefunden." });
  });

  it("adds a second copy to an existing title with its own slug and holding", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.boardGame.findUnique.mockResolvedValue({
      id: "game-1",
      title: "Catan",
    } as never);
    prismaMock.gameCopy.create.mockResolvedValue({ id: "copy-2" } as never);

    const result = await createGameCopy("game-1", { condition: "Neuwertig" });

    expect(result).toEqual({ success: true, id: "copy-2" });
    expect(prismaMock.gameCopy.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        slug: "catan",
        boardGameId: "game-1",
        condition: "Neuwertig",
      }),
    });
    expect(prismaMock.gameHolding.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        gameCopyId: "copy-2",
        unitId: "unit-unsortiert",
        origin: "INITIAL",
        recordedByMeepleId: "meeple-1",
      }),
    });
  });

  it("rejects an inventoryNumber that is already taken (#270)", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.boardGame.findUnique.mockResolvedValue({
      id: "game-1",
      title: "Catan",
    } as never);
    prismaMock.gameCopy.findFirst.mockResolvedValue({ id: "other" } as never);

    const result = await createGameCopy("game-1", { inventoryNumber: 12 });

    expect(result).toEqual({
      error: "Inventarnummer 12 ist bereits vergeben.",
    });
    expect(prismaMock.gameCopy.create).not.toHaveBeenCalled();
  });

  it("stores a free inventoryNumber", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.boardGame.findUnique.mockResolvedValue({
      id: "game-1",
      title: "Catan",
    } as never);
    prismaMock.gameCopy.create.mockResolvedValue({ id: "copy-2" } as never);

    const result = await createGameCopy("game-1", { inventoryNumber: 12 });

    expect(result).toEqual({ success: true, id: "copy-2" });
    expect(prismaMock.gameCopy.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ inventoryNumber: 12 }),
    });
  });
});

describe("getSuggestedInventoryNumber", () => {
  it("suggests the highest existing number plus one", async () => {
    prismaMock.gameCopy.aggregate.mockResolvedValue({
      _max: { inventoryNumber: 7 },
    } as never);

    const result = await getSuggestedInventoryNumber();

    expect(result).toBe(8);
  });

  it("suggests 1 when no copy has a number yet", async () => {
    prismaMock.gameCopy.aggregate.mockResolvedValue({
      _max: { inventoryNumber: null },
    } as never);

    expect(await getSuggestedInventoryNumber()).toBe(1);
  });

  it("rejects a non-integer inventoryNumber before writing (#543)", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      boardGameId: "game-1",
    } as never);

    const result = await updateGameCopy("copy-1", {
      inventoryNumber: Number.NaN,
    });

    expect(result).toEqual({
      error: "Inventarnummer muss eine positive ganze Zahl sein.",
    });
    expect(prismaMock.gameCopy.update).not.toHaveBeenCalled();
  });
});

describe("updateGameCopy", () => {
  it("rejects when the user lacks the games:manage permission", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys([]);

    const result = await updateGameCopy("copy-1", { condition: "Gebraucht" });

    expect(result).toEqual({ error: "Keine Berechtigung." });
    expect(prismaMock.gameCopy.update).not.toHaveBeenCalled();
  });

  it("updates the condition when authorized", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      boardGameId: "game-1",
    } as never);
    prismaMock.gameCopy.update.mockResolvedValue({
      boardGame: { slug: "catan" },
    } as never);

    const result = await updateGameCopy("copy-1", { condition: "Gebraucht" });

    expect(result).toEqual({ success: true });
    expect(prismaMock.gameCopy.update).toHaveBeenCalledWith({
      where: { id: "copy-1" },
      data: { condition: "Gebraucht" },
      include: { boardGame: { select: { slug: true } } },
    });
  });

  it("assigns an existing edition of the same title to the copy", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      boardGameId: "game-1",
    } as never);
    prismaMock.boardGameVersion.findFirst.mockResolvedValue({
      id: "version-1",
    } as never);
    prismaMock.gameCopy.update.mockResolvedValue({
      boardGame: { slug: "catan" },
    } as never);

    const result = await updateGameCopy("copy-1", {
      edition: { versionId: "version-1" },
    });

    expect(result).toEqual({ success: true });
    expect(prismaMock.boardGameVersion.findFirst).toHaveBeenCalledWith({
      where: { id: "version-1", boardGameId: "game-1" },
      select: { id: true },
    });
    expect(prismaMock.gameCopy.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ versionId: "version-1" }),
      }),
    );
  });

  it("refuses an edition that belongs to another title", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      boardGameId: "game-1",
    } as never);
    prismaMock.boardGameVersion.findFirst.mockResolvedValue(null);

    const result = await updateGameCopy("copy-1", {
      edition: { versionId: "foreign" },
    });

    expect(result).toEqual({
      error: "Edition gehört nicht zu diesem Titel.",
    });
    expect(prismaMock.gameCopy.update).not.toHaveBeenCalled();
  });

  it("removes the edition when null is passed", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      boardGameId: "game-1",
    } as never);
    prismaMock.gameCopy.update.mockResolvedValue({
      boardGame: { slug: "catan" },
    } as never);

    await updateGameCopy("copy-1", { edition: null });

    expect(prismaMock.gameCopy.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ versionId: null }),
      }),
    );
  });

  it("rejects an inventoryNumber already used by another copy (#270)", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      boardGameId: "game-1",
      inventoryNumber: null,
    } as never);
    prismaMock.gameCopy.findFirst.mockResolvedValue({ id: "other" } as never);

    const result = await updateGameCopy("copy-1", { inventoryNumber: 12 });

    expect(result).toEqual({
      error: "Inventarnummer 12 ist bereits vergeben.",
    });
    expect(prismaMock.gameCopy.update).not.toHaveBeenCalled();
  });

  it("updates the inventoryNumber when it is free", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      boardGameId: "game-1",
    } as never);
    prismaMock.gameCopy.update.mockResolvedValue({
      boardGame: { slug: "catan" },
    } as never);

    const result = await updateGameCopy("copy-1", { inventoryNumber: 12 });

    expect(result).toEqual({ success: true });
    expect(prismaMock.gameCopy.update).toHaveBeenCalledWith({
      where: { id: "copy-1" },
      data: { inventoryNumber: 12 },
      include: { boardGame: { select: { slug: true } } },
    });
  });
});

describe("deinventoriseGameCopy", () => {
  it("rejects when the user lacks the games:manage permission", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys([]);

    const result = await deinventoriseGameCopy("copy-1", "Verkauft");

    expect(result).toEqual({ error: "Keine Berechtigung." });
    expect(prismaMock.gameCopy.update).not.toHaveBeenCalled();
  });

  it("rejects when the reason is empty", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");

    const result = await deinventoriseGameCopy("copy-1", "   ");

    expect(result).toEqual({
      error: "Bitte einen Grund für die Deinventarisierung angeben.",
    });
    expect(prismaMock.gameCopy.update).not.toHaveBeenCalled();
  });

  it("sets status, archivedAt and archivedReason when authorized and valid", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.gameCopy.update.mockResolvedValue({
      id: "copy-1",
      condition: null,
      boardGame: { id: "game-1", title: "Arche Nova", slug: "arche-nova" },
    } as never);

    const result = await deinventoriseGameCopy("copy-1", "Verkauft 2026");

    expect(result).toEqual({ success: true });
    expect(prismaMock.gameCopy.update).toHaveBeenCalledWith({
      where: { id: "copy-1" },
      data: {
        status: "DEINVENTARISED",
        archivedAt: expect.any(Date),
        archivedReason: "Verkauft 2026",
      },
      include: {
        boardGame: { select: { id: true, title: true, slug: true } },
      },
    });
  });

  it("leaves the copy's open holding untouched — only the inventory status changes", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.gameCopy.update.mockResolvedValue({
      id: "copy-1",
      condition: null,
      boardGame: { id: "game-1", title: "Arche Nova", slug: "arche-nova" },
    } as never);

    await deinventoriseGameCopy("copy-1", "Verkauft 2026");

    expect(prismaMock.gameHolding.update).not.toHaveBeenCalled();
    expect(prismaMock.gameHolding.updateMany).not.toHaveBeenCalled();
  });

  it("creates exactly one spare part listing when the checkbox is set", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    ensureMeepleMock.mockResolvedValue({ id: "admin-meeple" });
    prismaMock.gameCopy.update.mockResolvedValue({
      id: "copy-1",
      condition: "Gebraucht",
      boardGame: { id: "game-1", title: "Arche Nova", slug: "arche-nova" },
    } as never);

    const result = await deinventoriseGameCopy("copy-1", "Verkauft 2026", true);

    expect(result).toEqual({ success: true });
    expect(prismaMock.sparePartListing.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.sparePartListing.create).toHaveBeenCalledWith({
      data: {
        title: "Arche Nova",
        boardGameId: "game-1",
        condition: "Gebraucht",
        description: null,
        keeperMeepleId: "admin-meeple",
      },
    });
  });

  it("creates no spare part listing when the checkbox is unset", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.gameCopy.update.mockResolvedValue({
      id: "copy-1",
      condition: "Gebraucht",
      boardGame: { id: "game-1", title: "Arche Nova", slug: "arche-nova" },
    } as never);

    await deinventoriseGameCopy("copy-1", "Verkauft 2026");

    expect(prismaMock.sparePartListing.create).not.toHaveBeenCalled();
  });
});

describe("requestCompletenessCheck", () => {
  it("rejects without ludothek:borrow", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys([]);

    const result = await requestCompletenessCheck("copy-1");

    expect(result).toEqual({ error: "Keine Berechtigung." });
    expect(prismaMock.gameCopy.update).not.toHaveBeenCalled();
  });

  it("is open to every meeple with ludothek:borrow (#850)", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys(["ludothek:borrow"]);

    expect(await requestCompletenessCheck("copy-1")).toEqual({
      success: true,
      alreadyMarked: false,
    });
  });

  it("sets the completeness-check flag", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");

    const result = await requestCompletenessCheck("copy-1");

    expect(result).toEqual({ success: true, alreadyMarked: false });
    expect(prismaMock.gameCopy.update).toHaveBeenCalledWith({
      where: { id: "copy-1" },
      data: { needsCompletenessCheck: true },
    });
  });
});

describe("requestCompletenessCheck — schon markiert (#563)", () => {
  it("reports an already marked copy instead of updating it", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      needsCompletenessCheck: true,
    } as never);

    const result = await requestCompletenessCheck("copy-1");

    expect(result).toEqual({ success: true, alreadyMarked: true });
    expect(prismaMock.gameCopy.update).not.toHaveBeenCalled();
  });
});

describe("markUnitForCompletenessCheck (#563)", () => {
  it("rejects without games:manage", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys([]);

    expect(await markUnitForCompletenessCheck("unit-1")).toEqual({
      error: "Keine Berechtigung.",
    });
    expect(prismaMock.gameCopy.updateMany).not.toHaveBeenCalled();
  });

  it("marks only the games directly in the unit and returns the count", async () => {
    getCurrentUserMock.mockResolvedValue({ id: "user-1" });
    mockPermissionKeys("all");
    prismaMock.gameCopy.updateMany.mockResolvedValue({ count: 5 });

    const result = await markUnitForCompletenessCheck("unit-1");

    expect(result).toEqual({ success: true, count: 5 });
    // Direkte Inhalte = offener Aufenthalt genau in dieser Einheit; Spiele in
    // Unterkisten haben ihren Aufenthalt in der Unterkiste.
    expect(prismaMock.gameCopy.updateMany).toHaveBeenCalledWith({
      where: {
        status: { not: "DEINVENTARISED" },
        needsCompletenessCheck: false,
        holdings: { some: { unitId: "unit-1", endedAt: null } },
      },
      data: { needsCompletenessCheck: true },
    });
  });
});
