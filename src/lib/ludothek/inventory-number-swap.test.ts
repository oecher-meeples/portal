import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockPermissionKeys, prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  unstable_rethrow: vi.fn(),
}));
vi.mock("@/lib/auth/server", () => ({
  getCurrentUser: vi.fn().mockResolvedValue({ id: "user-1" }),
}));
vi.mock("@/lib/auth/action-guards", async () =>
  (await import("@/lib/__mocks__/action-guards")).currentUserGuards(),
);

const { loadSwapCopies, swapInventoryNumbers } =
  await import("./inventory-number-swap");

const FIRST = { id: "copy-a", inventoryNumber: 1 };
const SECOND = { id: "copy-b", inventoryNumber: 2 };

beforeEach(() => {
  vi.clearAllMocks();
  mockPermissionKeys(["games:manage", "admin:access"]);
  prismaMock.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(prismaMock) : Promise.all(arg as never),
  );
  prismaMock.gameCopy.updateMany.mockResolvedValue({ count: 1 });
  prismaMock.gameCopy.findMany.mockResolvedValue([
    { boardGame: { slug: "knatsch" } },
  ] as never);
});

describe("swapInventoryNumbers (#1064)", () => {
  it.each([[["games:manage"]], [["admin:access"]], [[]]])(
    "refuses with %j",
    async (keys) => {
      mockPermissionKeys(keys);

      expect(await swapInventoryNumbers(FIRST, SECOND)).toEqual({
        error: "Keine Berechtigung.",
      });
      expect(await loadSwapCopies()).toEqual({ error: "Keine Berechtigung." });
      expect(prismaMock.gameCopy.updateMany).not.toHaveBeenCalled();
    },
  );

  it("moves both numbers within one transaction", async () => {
    expect(await swapInventoryNumbers(FIRST, SECOND)).toEqual({
      success: true,
    });

    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(
      prismaMock.gameCopy.updateMany.mock.calls.map(([args]) => args),
    ).toEqual([
      {
        where: { id: "copy-a", inventoryNumber: 1 },
        data: { inventoryNumber: null },
      },
      {
        where: { id: "copy-b", inventoryNumber: 2 },
        data: { inventoryNumber: 1 },
      },
      {
        where: { id: "copy-a", inventoryNumber: null },
        data: { inventoryNumber: 2 },
      },
    ]);
  });

  it("aborts the transaction when a number changed meanwhile", async () => {
    prismaMock.gameCopy.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    const result = await swapInventoryNumbers(FIRST, SECOND);

    expect(result.error).toMatch(/inzwischen geändert/);
    expect(prismaMock.gameCopy.updateMany).toHaveBeenCalledTimes(2);
  });

  it("needs two different copies", async () => {
    expect((await swapInventoryNumbers(FIRST, FIRST)).error).toBeDefined();
  });

  it("lists numbered copies with their title", async () => {
    prismaMock.gameCopy.findMany.mockResolvedValue([
      {
        id: "copy-a",
        boardGameId: "game-1",
        inventoryNumber: 1,
        boardGame: { title: "Knatsch" },
      },
    ] as never);

    expect(await loadSwapCopies()).toEqual({
      success: true,
      copies: [
        {
          id: "copy-a",
          boardGameId: "game-1",
          inventoryNumber: 1,
          title: "Knatsch",
        },
      ],
    });
  });
});
