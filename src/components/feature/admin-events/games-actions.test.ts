import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const requirePermissionMock = vi.fn();
vi.mock("@/lib/auth/action-guards", async () =>
  (await import("@/lib/__mocks__/action-guards")).actionGuardsFrom((...args) =>
    requirePermissionMock(...args),
  ),
);

const { createEventShelf } = await import("./games-actions");

beforeEach(() => {
  requirePermissionMock.mockResolvedValue({ id: "admin" });
  prismaMock.storageUnit.findMany.mockResolvedValue([
    { code: "OM-SHELF-0001" },
  ] as never);
  prismaMock.storageUnit.create.mockResolvedValue({
    id: "s",
    code: "OM-SHELF-0002",
  } as never);
});

describe("createEventShelf (#756)", () => {
  it("requires events:manage", async () => {
    requirePermissionMock.mockRejectedValue(new Error("403"));
    await expect(createEventShelf("e", "Regal A")).rejects.toThrow("403");
    expect(prismaMock.storageUnit.create).not.toHaveBeenCalled();
    expect(requirePermissionMock).toHaveBeenCalledWith("events:manage");
  });

  it("creates a shelf under the event unit, marked for the event", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue({
      id: "unit-event",
      retiredAt: null,
    } as never);

    const result = await createEventShelf("e", " Regal A ");

    expect(result).toEqual({ success: true });
    expect(prismaMock.storageUnit.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        code: "OM-SHELF-0002",
        kind: "SHELF",
        label: "Regal A",
        parentUnitId: "unit-event",
        createdForEventId: "e",
      }),
    });
  });

  it("rejects an event without an active event unit", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);
    expect(await createEventShelf("e", "Regal")).toEqual({
      error: "Dieses Event hat keine Event-Einheit.",
    });
    expect(prismaMock.storageUnit.create).not.toHaveBeenCalled();
  });

  it("rejects an empty label", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue({
      id: "u",
      retiredAt: null,
    } as never);
    expect(await createEventShelf("e", "  ")).toEqual({
      error: "Bitte ein Label angeben.",
    });
  });
});
