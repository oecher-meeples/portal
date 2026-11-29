import { describe, expect, it, vi } from "vitest";

const listEventUnitTree = vi.fn();
vi.mock("@/lib/ludothek/event-unit-tree", () => ({
  listEventUnitTree: (...args: unknown[]) => listEventUnitTree(...args),
}));
vi.mock("@/lib/utils/prisma", () => ({ prisma: {} }));

const { collectEventLabelUnits } = await import("./event-label-units");

const node = (id: string, code: string, kind: string, extra = {}) => ({
  id,
  code,
  label: id,
  kind,
  parentUnitId: null,
  createdForEvent: false,
  copyCount: 0,
  depth: 0,
  ...extra,
});

describe("collectEventLabelUnits (#758)", () => {
  it("collects the event unit, event shelves and relocated boxes", async () => {
    listEventUnitTree.mockResolvedValue({
      retired: false,
      root: node("root", "OM-BOX-0007", "EVENT"),
      attached: [
        node("shelf", "OM-SHELF-0001", "SHELF", { createdForEvent: true }),
        node("box", "OM-BOX-0003", "BOX"),
      ],
    });

    expect(await collectEventLabelUnits("e")).toEqual([
      { id: "root", code: "OM-BOX-0007", label: "root", kind: "EVENT" },
      { id: "shelf", code: "OM-SHELF-0001", label: "shelf", kind: "SHELF" },
      { id: "box", code: "OM-BOX-0003", label: "box", kind: "BOX" },
    ]);
  });

  it("is empty without an event unit or after cleanup", async () => {
    listEventUnitTree.mockResolvedValueOnce(null);
    expect(await collectEventLabelUnits("e")).toEqual([]);

    listEventUnitTree.mockResolvedValueOnce({
      retired: true,
      root: node("root", "OM-BOX-0007", "EVENT"),
      attached: [],
    });
    expect(await collectEventLabelUnits("e")).toEqual([]);
  });
});
