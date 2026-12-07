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

const cleanupEventUnitMock = vi.fn();
vi.mock("@/lib/ludothek/event-unit-cleanup", () => ({
  cleanupEventUnit: (...args: unknown[]) => cleanupEventUnitMock(...args),
}));

const { createEventShelf, cleanupEventGames } = await import("./games-actions");

beforeEach(() => {
  requirePermissionMock.mockResolvedValue({ id: "admin" });
  prismaMock.storageUnit.findMany.mockResolvedValue([
    { code: "OM-E-0001" },
  ] as never);
  prismaMock.storageUnitCodeAlias.findMany.mockResolvedValue([]);
  prismaMock.storageUnit.create.mockResolvedValue({
    id: "s",
    code: "OM-E-0002",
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
        code: "OM-E-0002",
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

describe("cleanupEventGames (#757)", () => {
  it("requires events:manage and cleans up as the acting meeple", async () => {
    requirePermissionMock.mockResolvedValue({ id: "admin" });
    cleanupEventUnitMock.mockResolvedValue({
      success: true,
      eventUnit: "retired",
    });

    const result = await cleanupEventGames("e", { shelf: "delete" });

    expect(requirePermissionMock).toHaveBeenCalledWith("events:manage");
    expect(cleanupEventUnitMock).toHaveBeenCalledWith("e", {
      actorMeepleId: "admin",
      decisions: { shelf: "delete" },
    });
    expect(result).toEqual({ success: true });
  });

  it("passes the domain error through", async () => {
    requirePermissionMock.mockResolvedValue({ id: "admin" });
    cleanupEventUnitMock.mockResolvedValue({ error: "Noch Spiele." });
    expect(await cleanupEventGames("e", {})).toEqual({ error: "Noch Spiele." });
  });

  it("is forbidden without the permission", async () => {
    requirePermissionMock.mockRejectedValue(new Error("403"));
    await expect(cleanupEventGames("e", {})).rejects.toThrow("403");
    expect(cleanupEventUnitMock).not.toHaveBeenCalled();
  });
});
