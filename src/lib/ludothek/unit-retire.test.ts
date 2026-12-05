import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
const closeAndOpen = vi.fn();
const ensureUnsortiertUnit = vi.fn();
vi.mock("@/lib/ludothek/holdings", () => ({
  closeAndOpen,
  ensureUnsortiertUnit,
}));

const { retireUnit } = await import("./unit-retire");

beforeEach(() => {
  closeAndOpen.mockReset();
  ensureUnsortiertUnit.mockResolvedValue({ id: "unsortiert" });
  prismaMock.gameHolding.count.mockResolvedValue(0);
  prismaMock.storageUnit.count.mockResolvedValue(0);
  prismaMock.gameHolding.findMany.mockResolvedValue([
    { gameCopyId: "kaputt" },
  ] as never);
  prismaMock.$transaction.mockImplementation((arg) =>
    (arg as (tx: unknown) => Promise<never>)(prismaMock),
  );
});

describe("retireUnit (#1043)", () => {
  it("moves deinventorised copies to „Unsortiert“ and retires", async () => {
    await retireUnit("box", "me");

    expect(closeAndOpen).toHaveBeenCalledWith(
      prismaMock,
      expect.objectContaining({
        gameCopyId: "kaputt",
        target: { unitId: "unsortiert" },
      }),
    );
    expect(prismaMock.storageUnit.update).toHaveBeenCalled();
  });

  it("refuses while games or sub units remain", async () => {
    prismaMock.storageUnit.count.mockResolvedValue(1);

    await expect(retireUnit("box", "me")).rejects.toThrow("nicht leer");
    expect(closeAndOpen).not.toHaveBeenCalled();
  });

  it("refuses to empty „Unsortiert“ into itself", async () => {
    await expect(retireUnit("unsortiert", "me")).rejects.toThrow("Unsortiert");
    expect(prismaMock.storageUnit.update).not.toHaveBeenCalled();
  });
});
