import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockPermissionKeys, prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const getCurrentUserMock = vi.fn();
vi.mock("@/lib/auth/server", () => ({ getCurrentUser: getCurrentUserMock }));
vi.mock("@/lib/members/meeples", async () => ({
  ...(await vi.importActual<typeof import("@/lib/members/meeples")>(
    "@/lib/members/meeples",
  )),
  ensureMeeple: vi.fn().mockResolvedValue({ id: "meeple-1" }),
}));

const { updateGameCopy } = await import("./game-copies");

beforeEach(() => {
  getCurrentUserMock.mockResolvedValue({ id: "user-1" });
  mockPermissionKeys(["games:manage"]);
  prismaMock.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(prismaMock) : Promise.all(arg as never),
  );
  prismaMock.gameCopy.findUnique.mockResolvedValue({
    boardGameId: "game-1",
    inventoryNumber: 12,
  } as never);
  prismaMock.gameCopy.update.mockResolvedValue({
    boardGame: { slug: "catan" },
  } as never);
});

describe("updateGameCopy — vergebene Inventarnummer (#1012)", () => {
  it.each([
    ["ändern", 13],
    ["entfernen", null],
    ["durch Unlesbares ersetzen", Number.NaN],
  ])("lässt sie nicht %s", async (_, inventoryNumber) => {
    const result = await updateGameCopy("copy-1", { inventoryNumber });

    expect(result).toEqual({
      error: "Inventarnummer 12 ist vergeben und lässt sich nicht mehr ändern.",
    });
    expect(prismaMock.gameCopy.update).not.toHaveBeenCalled();
  });

  it.each([
    ["ändern", 13],
    ["entfernen", null],
  ])("lässt Admins sie %s", async (_, inventoryNumber) => {
    mockPermissionKeys("all");

    expect(await updateGameCopy("copy-1", { inventoryNumber })).toEqual({
      success: true,
    });
    expect(prismaMock.gameCopy.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { inventoryNumber } }),
    );
  });

  it("speichert weiter, wenn sie unverändert mitkommt", async () => {
    expect(await updateGameCopy("copy-1", { inventoryNumber: 12 })).toEqual({
      success: true,
    });
  });

  it("lässt beim Teil-Update den Mängelvermerk stehen", async () => {
    await updateGameCopy("copy-1", { ruleBookLanguages: ["DE"] });

    expect(prismaMock.gameCopy.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { ruleBookLanguages: ["DE"] } }),
    );
  });
});
