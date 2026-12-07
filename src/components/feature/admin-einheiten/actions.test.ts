import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/server", () => ({ getCurrentUser: vi.fn() }));

const requirePermissionMock = vi.fn();

const ensureMeepleMock = vi.fn();
vi.mock("@/lib/members/meeples", async () => {
  const actual = await vi.importActual<typeof import("@/lib/members/meeples")>(
    "@/lib/members/meeples",
  );
  return { ...actual, ensureMeeple: ensureMeepleMock };
});
vi.mock("@/lib/auth/action-guards", async () =>
  (await import("@/lib/__mocks__/action-guards")).actionGuardsFrom((...args) =>
    requirePermissionMock(...args),
  ),
);

const {
  createStorageUnit,
  moveAllUnitGames,
  moveUnitContents,
  previewUnitTreeMove,
  retireStorageUnit,
  setUnitParent,
  updateStorageUnit,
} = await import("./actions");

class ForbiddenError extends Error {}

beforeEach(() => {
  requirePermissionMock.mockResolvedValue({ id: "admin-user" });
  ensureMeepleMock.mockResolvedValue({ id: "admin-meeple" });
  prismaMock.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(prismaMock) : Promise.all(arg as never),
  );
});

describe("without the games:manage permission", () => {
  it("changes nothing in the database", async () => {
    requirePermissionMock.mockRejectedValue(new ForbiddenError("/403"));

    await expect(
      createStorageUnit({ kind: "BOX", label: "Testkarton" }),
    ).rejects.toThrow(ForbiddenError);
    await expect(updateStorageUnit("unit-1", { label: "x" })).rejects.toThrow(
      ForbiddenError,
    );
    await expect(retireStorageUnit("unit-1")).rejects.toThrow(ForbiddenError);
    await expect(setUnitParent("unit-1", "unit-2")).rejects.toThrow(
      ForbiddenError,
    );

    expect(prismaMock.storageUnit.create).not.toHaveBeenCalled();
    expect(prismaMock.storageUnit.update).not.toHaveBeenCalled();
  });
});

describe("createStorageUnit", () => {
  it("generates the next free OM-E- code (#1120)", async () => {
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { code: "OM-E-0001" },
    ] as never);
    prismaMock.storageUnitCodeAlias.findMany.mockResolvedValue([]);
    prismaMock.storageUnit.create.mockResolvedValue({
      id: "unit-2",
      code: "OM-E-0002",
    } as never);

    const result = await createStorageUnit({
      kind: "BOX",
      label: "Zweiter Karton",
    });

    expect(result).toEqual({
      success: true,
      id: "unit-2",
      code: "OM-E-0002",
    });
  });

  it("rejects an empty label", async () => {
    const result = await createStorageUnit({ kind: "BOX", label: "  " });

    expect(result).toEqual({ error: "Bitte ein Label angeben." });
    expect(prismaMock.storageUnit.create).not.toHaveBeenCalled();
  });

  it("uses an explicit code instead of generating one", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);
    prismaMock.storageUnitCodeAlias.findUnique.mockResolvedValue(null);
    prismaMock.storageUnit.create.mockResolvedValue({
      id: "unit-3",
      code: "OM-E-9999",
    } as never);

    const result = await createStorageUnit({
      kind: "BOX",
      label: "Sonderkarton",
      code: "OM-E-9999",
    });

    expect(result).toEqual({
      success: true,
      id: "unit-3",
      code: "OM-E-9999",
    });
    expect(prismaMock.storageUnit.findMany).not.toHaveBeenCalled();
    expect(prismaMock.storageUnit.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ code: "OM-E-9999" }),
    });
  });

  it("rejects an explicit code that's already taken", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue({
      id: "existing",
    } as never);

    const result = await createStorageUnit({
      kind: "BOX",
      label: "Sonderkarton",
      code: "OM-E-0001",
    });

    expect(result).toEqual({
      error: "Der Code „OM-E-0001“ ist bereits vergeben.",
    });
    expect(prismaMock.storageUnit.create).not.toHaveBeenCalled();
  });

  it("rejects an explicit code that lives on as an alias (#1120)", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);
    prismaMock.storageUnitCodeAlias.findUnique.mockResolvedValue({
      storageUnitId: "other",
    } as never);

    const result = await createStorageUnit({
      kind: "BOX",
      label: "Sonderkarton",
      code: "OM-E-0004",
    });

    expect(result).toEqual({
      error: "Der Code „OM-E-0004“ ist bereits vergeben.",
    });
  });

  it("refuses an old prefix for a new unit (#1120)", async () => {
    const result = await createStorageUnit({
      kind: "BOX",
      label: "Alt",
      code: "OM-BOX-0042",
    });

    expect(result).toEqual({
      error: "Neue Einheiten bekommen nur OM-E-Codes.",
    });
    expect(prismaMock.storageUnit.create).not.toHaveBeenCalled();
  });
});

describe("retireStorageUnit", () => {
  beforeEach(() => {
    prismaMock.gameHolding.findMany.mockResolvedValue([]);
    prismaMock.gameHolding.count.mockResolvedValue(0);
    prismaMock.storageUnit.count.mockResolvedValue(0);
  });

  it("rejects retiring a unit that still holds games", async () => {
    prismaMock.gameHolding.count.mockResolvedValue(1);

    const result = await retireStorageUnit("unit-1");

    expect(result).toEqual({
      error:
        "Diese Einheit ist nicht leer — erst Spiele und untergeordnete Einheiten umlagern.",
    });
    expect(prismaMock.storageUnit.update).not.toHaveBeenCalled();
  });

  it("rejects retiring a unit that still has child units", async () => {
    prismaMock.storageUnit.count.mockResolvedValue(1);

    const result = await retireStorageUnit("unit-1");

    expect(result).toHaveProperty("error", expect.stringMatching(/nicht leer/));
  });

  it("retires an empty unit", async () => {
    prismaMock.storageUnit.update.mockResolvedValue({} as never);

    const result = await retireStorageUnit("unit-1");

    expect(result).toEqual({ success: true });
    expect(prismaMock.storageUnit.update).toHaveBeenCalledWith({
      where: { id: "unit-1" },
      data: { retiredAt: expect.any(Date) },
    });
  });
});

describe("setUnitParent", () => {
  it("rejects a unit becoming its own parent", async () => {
    const result = await setUnitParent("unit-1", "unit-1");

    expect(result).toEqual({
      error: "Eine Einheit kann nicht in sich selbst stehen.",
    });
    expect(prismaMock.storageUnit.update).not.toHaveBeenCalled();
  });

  it("prevents a cycle in the storage chain", async () => {
    // unit-2's parent is unit-1, so unit-1 cannot become a child of unit-2.
    prismaMock.storageUnit.findUnique.mockResolvedValueOnce({
      parentUnitId: "unit-1",
    } as never);

    const result = await setUnitParent("unit-1", "unit-2");

    expect(result).toEqual({
      error: "Das würde einen Kreis in der Standort-Kette erzeugen.",
    });
  });

  it("records exactly one storage unit move and closes the previous one", async () => {
    prismaMock.storageUnit.findUnique
      // wouldCreateCycle walk: unit-2 has no parent
      .mockResolvedValueOnce({ parentUnitId: null } as never)
      // the unit itself, read before moving
      .mockResolvedValueOnce({
        id: "unit-1",
        keeperMeepleId: null,
        locationNote: null,
        retiredAt: null,
      } as never)
      // requireOpenUnit inside moveStorageUnit
      .mockResolvedValueOnce({ id: "unit-1", retiredAt: null } as never);
    prismaMock.storageUnitMove.updateMany.mockResolvedValue({
      count: 1,
    } as never);
    prismaMock.storageUnitMove.create.mockResolvedValue({} as never);
    prismaMock.storageUnit.update.mockResolvedValue({} as never);

    const result = await setUnitParent("unit-1", "unit-2");

    expect(result).toEqual({ success: true });
    expect(prismaMock.storageUnitMove.updateMany).toHaveBeenCalledWith({
      where: { unitId: "unit-1", endedAt: null },
      data: { endedAt: expect.any(Date) },
    });
    expect(prismaMock.storageUnitMove.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.storageUnitMove.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        unitId: "unit-1",
        parentUnitId: "unit-2",
      }),
    });
  });

  it("nests a shelf under an Event storage unit the same way (#273 Stufe 2)", async () => {
    prismaMock.storageUnit.findUnique
      // wouldCreateCycle walk: the event unit has no parent of its own
      .mockResolvedValueOnce({ parentUnitId: null } as never)
      // the shelf itself, read before moving
      .mockResolvedValueOnce({
        id: "shelf-1",
        keeperMeepleId: null,
        locationNote: null,
        retiredAt: null,
      } as never)
      // requireOpenUnit inside moveStorageUnit
      .mockResolvedValueOnce({ id: "shelf-1", retiredAt: null } as never);
    prismaMock.storageUnitMove.updateMany.mockResolvedValue({
      count: 0,
    } as never);
    prismaMock.storageUnitMove.create.mockResolvedValue({} as never);
    prismaMock.storageUnit.update.mockResolvedValue({} as never);

    const result = await setUnitParent("shelf-1", "event-unit-1");

    expect(result).toEqual({ success: true });
    expect(prismaMock.storageUnitMove.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        unitId: "shelf-1",
        parentUnitId: "event-unit-1",
      }),
    });
  });
});

describe("moveUnitContents (#1031)", () => {
  beforeEach(() => {
    prismaMock.storageUnit.findUnique.mockResolvedValue({
      id: "target",
      parentUnitId: null,
      retiredAt: null,
    } as never);
    prismaMock.gameHolding.findMany.mockResolvedValue([]);
    prismaMock.storageUnit.findMany.mockResolvedValue([]);
  });

  it("requires games:manage", async () => {
    requirePermissionMock.mockRejectedValue(new ForbiddenError("/403"));

    await expect(moveUnitContents("source", "target")).rejects.toThrow(
      ForbiddenError,
    );
  });

  it("rejects the unit itself as target", async () => {
    const result = await moveUnitContents("source", "source");

    expect(result).toHaveProperty("error");
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("rejects a retired target", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue({
      id: "target",
      parentUnitId: null,
      retiredAt: new Date(),
    } as never);

    expect(await moveUnitContents("source", "target")).toHaveProperty("error");
  });

  it("reports an empty unit", async () => {
    expect(await moveUnitContents("source", "target")).toEqual({
      error: "Diese Einheit ist leer.",
    });
  });

  it("relocates games and child units, keeping their keeper", async () => {
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { id: "h1", gameCopyId: "copy-1", unitId: "source" },
    ] as never);
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { id: "child", keeperMeepleId: "keeper", locationNote: "links" },
    ] as never);
    prismaMock.gameHolding.create.mockResolvedValue({ id: "h2" } as never);

    const result = await moveUnitContents("source", "target");

    expect(result).toEqual({ success: true });
    expect(prismaMock.gameHolding.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        gameCopyId: "copy-1",
        unitId: "target",
        origin: "RELOCATION",
      }),
    });
    expect(prismaMock.storageUnit.update).toHaveBeenCalledWith({
      where: { id: "child" },
      data: {
        parentUnitId: "target",
        keeperMeepleId: "keeper",
        locationNote: "links",
      },
    });
    expect(prismaMock.storageUnit.update).toHaveBeenCalledTimes(1);
  });
});

describe("moveAllUnitGames (#1031)", () => {
  const holding = (id: string, copy: Record<string, unknown> = {}) => ({
    id,
    gameCopyId: `copy-${id}`,
    unitId: "box",
    gameCopy: {
      status: "ACTIVE",
      inventoryNumber: 1,
      boardGame: { title: id },
      disputes: [],
      eventLoans: [],
      ...copy,
    },
  });

  beforeEach(() => {
    prismaMock.storageUnit.findUnique.mockResolvedValue({
      id: "event-unit",
      retiredAt: null,
    } as never);
    // keller → regal → box
    prismaMock.storageUnit.findMany
      .mockResolvedValueOnce([{ id: "regal" }] as never)
      .mockResolvedValueOnce([{ id: "box" }] as never)
      .mockResolvedValue([]);
    prismaMock.gameHolding.findMany.mockResolvedValue([
      holding("azul"),
      holding("catan", { disputes: [{ id: "d" }] }),
      holding("dixit", { eventLoans: [{ id: "l" }] }),
      holding("uno", { status: "DEINVENTARISED" }),
    ] as never);
    prismaMock.gameHolding.create.mockResolvedValue({ id: "new" } as never);
  });

  it("requires games:manage", async () => {
    requirePermissionMock.mockRejectedValue(new ForbiddenError("/403"));

    await expect(moveAllUnitGames("keller", "event-unit")).rejects.toThrow(
      ForbiddenError,
    );
    await expect(previewUnitTreeMove("keller")).rejects.toThrow(ForbiddenError);
  });

  it("previews movable and skipped games of the whole tree", async () => {
    const preview = await previewUnitTreeMove("keller");

    expect(preview.movableCount).toBe(2);
    expect(preview.skipped.map((game) => game.reason)).toEqual([
      "ungeklärt",
      "beim Event verliehen",
    ]);
    expect(prismaMock.gameHolding.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { unitId: { in: ["keller", "regal", "box"] }, endedAt: null },
      }),
    );
  });

  it("books only the movable games and leaves the units alone", async () => {
    expect(await moveAllUnitGames("keller", "event-unit")).toEqual({
      success: true,
    });

    expect(prismaMock.gameHolding.create).toHaveBeenCalledTimes(2);
    expect(prismaMock.gameHolding.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        gameCopyId: "copy-azul",
        unitId: "event-unit",
      }),
    });
    expect(prismaMock.storageUnit.update).not.toHaveBeenCalled();
  });

  it("rejects a retired target", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);

    expect(await moveAllUnitGames("keller", "weg")).toHaveProperty("error");
  });

  it("reports when nothing can be moved", async () => {
    prismaMock.gameHolding.findMany.mockResolvedValue([]);

    expect(await moveAllUnitGames("keller", "event-unit")).toEqual({
      error: "Hier liegt kein umlagerbares Spiel.",
    });
  });
});
