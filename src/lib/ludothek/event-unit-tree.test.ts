import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { listEventUnitTree } = await import("./event-unit-tree");

const unit = (id: string, parentUnitId: string | null, extra = {}) => ({
  id,
  code: `OM-${id}`,
  label: id,
  kind: "SHELF",
  parentUnitId,
  createdForEventId: null,
  ...extra,
});

beforeEach(() => {
  prismaMock.gameHolding.findMany.mockResolvedValue([] as never);
});

describe("listEventUnitTree (#756)", () => {
  it("is null without an event unit", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);
    expect(await listEventUnitTree("e")).toBeNull();
  });

  it("returns root and attached units depth-first with marker and counts", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(
      unit("root", null, { kind: "EVENT" }) as never,
    );
    prismaMock.storageUnit.findMany
      .mockResolvedValueOnce([
        unit("a", "root", { createdForEventId: "e" }),
        unit("b", "root"),
      ] as never)
      .mockResolvedValueOnce([unit("a1", "a")] as never)
      .mockResolvedValue([] as never);
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { unitId: "a" },
      { unitId: "a" },
      { unitId: "a" },
    ] as never);

    const tree = await listEventUnitTree("e");

    expect(tree!.retired).toBe(false);
    expect(tree!.root).toMatchObject({ id: "root", depth: 0, copyCount: 0 });
    expect(tree!.attached.map((u) => u.id)).toEqual(["a", "a1", "b"]);
    expect(tree!.attached[0]).toMatchObject({
      createdForEvent: true,
      copyCount: 3,
      depth: 1,
    });
    expect(tree!.attached[2].createdForEvent).toBe(false);
  });

  it("excludes retired units in the query", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(
      unit("root", null) as never,
    );
    prismaMock.storageUnit.findMany.mockResolvedValue([] as never);

    await listEventUnitTree("e");

    expect(prismaMock.storageUnit.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { parentUnitId: { in: ["root"] }, retiredAt: null },
      }),
    );
  });
});
