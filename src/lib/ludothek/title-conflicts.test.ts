import { describe, expect, it, vi } from "vitest";
import { prismaMock, prismaTxMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { applyOwnerChanges, findTitleConflicts } =
  await import("./title-conflicts");
const { isValidTitleConflictValue } = await import("./title-conflict-fields");

const EAN = "4015566600225";
const EAN_2 = "9783897775329";

function mockTitles() {
  prismaMock.boardGame.findUnique.mockImplementation(((args: {
    where: { id?: string; bggId?: number };
  }) => {
    if (args.where.bggId === 447208) return Promise.resolve({ id: "other" });
    if (args.where.id === "own") {
      return Promise.resolve({ title: "Neu", imageUrl: null, copies: [] });
    }
    if (args.where.id === "other") {
      return Promise.resolve({
        title: "Alt",
        imageUrl: "x.png",
        copies: [{ inventoryNumber: 7 }, { inventoryNumber: null }],
      });
    }
    return Promise.resolve(null);
  }) as never);
}

describe("findTitleConflicts", () => {
  it("describes both titles for a taken bggId and ean", async () => {
    mockTitles();
    prismaMock.boardGameEan.findUnique.mockResolvedValue({
      boardGameId: "other",
    } as never);

    const conflicts = await findTitleConflicts("own", {
      bggId: 447208,
      eans: [EAN],
    });

    expect(conflicts.map((c) => [c.field, c.value])).toEqual([
      ["bggId", "447208"],
      ["ean", EAN],
    ]);
    expect(conflicts[0].owner).toEqual({
      id: "other",
      title: "Alt",
      imageUrl: "x.png",
      copyCount: 2,
      inventoryNumbers: [7],
    });
    expect(conflicts[0].current.title).toBe("Neu");
  });

  it("ignores own and already decided values", async () => {
    mockTitles();
    prismaMock.boardGameEan.findUnique.mockResolvedValue({
      boardGameId: "own",
    } as never);

    await expect(
      findTitleConflicts("own", { bggId: 447208, eans: [EAN] }, [
        {
          ownerId: "other",
          field: "bggId",
          value: "447208",
          replacement: null,
        },
      ]),
    ).resolves.toEqual([]);
  });
});

describe("applyOwnerChanges", () => {
  const bggChange = {
    ownerId: "other",
    field: "bggId" as const,
    value: "447208",
    replacement: null,
  };
  const eanChange = {
    ownerId: "other",
    field: "ean" as const,
    value: EAN,
    replacement: null,
  };

  it("removes or replaces the owner's bggId", async () => {
    prismaMock.boardGame.updateMany.mockResolvedValue({ count: 1 });

    await applyOwnerChanges(prismaTxMock, [
      bggChange,
      { ...bggChange, replacement: "12" },
    ]);

    expect(prismaMock.boardGame.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: "other", bggId: 447208 },
      data: { bggId: null },
    });
    expect(prismaMock.boardGame.updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: "other", bggId: 447208 },
      data: { bggId: 12 },
    });
  });

  it("replaces the owner's ean", async () => {
    prismaMock.boardGameEan.deleteMany.mockResolvedValue({ count: 1 });

    await applyOwnerChanges(prismaTxMock, [
      { ...eanChange, replacement: EAN_2 },
    ]);

    expect(prismaMock.boardGameEan.create).toHaveBeenCalledWith({
      data: { boardGameId: "other", ean: EAN_2 },
    });
  });

  it("rejects invalid or unchanged replacements", async () => {
    await expect(
      applyOwnerChanges(prismaTxMock, [{ ...eanChange, replacement: "1" }]),
    ).rejects.toThrow("ungültig");
    await expect(
      applyOwnerChanges(prismaTxMock, [
        { ...bggChange, replacement: "447208" },
      ]),
    ).rejects.toThrow("unterscheiden");
  });

  it("rejects a replacement bggId taken by a third title", async () => {
    prismaMock.boardGame.findUnique.mockResolvedValue({
      title: "Catan",
    } as never);

    await expect(
      applyOwnerChanges(prismaTxMock, [{ ...bggChange, replacement: "13" }]),
    ).rejects.toThrow("„Catan“");
  });

  it("rejects a stale conflict", async () => {
    prismaMock.boardGame.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.boardGameEan.deleteMany.mockResolvedValue({ count: 0 });

    for (const change of [bggChange, eanChange]) {
      await expect(applyOwnerChanges(prismaTxMock, [change])).rejects.toThrow(
        "inzwischen geändert",
      );
    }
  });
});

describe("isValidTitleConflictValue", () => {
  it("checks per field", () => {
    expect(isValidTitleConflictValue("bggId", "12")).toBe(true);
    expect(isValidTitleConflictValue("bggId", "a")).toBe(false);
    expect(isValidTitleConflictValue("ean", EAN)).toBe(true);
  });
});
