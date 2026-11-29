import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { cleanupEventUnit, eventUnitCleanupBlockedReason } =
  await import("./event-unit-cleanup");

const NOW = new Date("2027-06-01T12:00:00Z");
const EVENT_ID = "event-1";
const ACTOR = "meeple-1";
const ENDED = {
  startsAt: new Date("2027-05-20T08:00:00Z"),
  endsAt: new Date("2027-05-21T23:59:59Z"),
};

function root(overrides: Record<string, unknown> = {}) {
  return { id: "root", retiredAt: null, event: ENDED, ...overrides };
}

function unit(
  id: string,
  parentUnitId: string,
  createdForEventId: string | null,
  extra: Record<string, unknown> = {},
) {
  return {
    id,
    parentUnitId,
    createdForEventId,
    retiredAt: null,
    keeperMeepleId: null,
    locationNote: null,
    ...extra,
  };
}

/** Baum: root → [children]; `collectUnitTree` fragt je Ebene per findMany. */
function setTree(children: ReturnType<typeof unit>[]) {
  prismaMock.storageUnit.findMany.mockImplementation((async (args: {
    where: { parentUnitId?: unknown; id?: unknown };
  }) => {
    if (args.where.id) return children;
    const parents = (args.where.parentUnitId as { in?: string[] })?.in;
    if (parents) {
      return children
        .filter((c) => parents.includes(c.parentUnitId))
        .map((c) => ({ id: c.id }));
    }
    return children
      .filter((c) => c.parentUnitId === args.where.parentUnitId)
      .map((c) => ({ id: c.id, keeperMeepleId: null, locationNote: null }));
  }) as never);
}

beforeEach(() => {
  prismaMock.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(prismaMock) : Promise.all(arg as never),
  );
  prismaMock.storageUnit.findUnique.mockResolvedValue(root() as never);
  prismaMock.gameHolding.count.mockResolvedValue(0);
  setTree([]);
});

describe("eventUnitCleanupBlockedReason (#757)", () => {
  it("blocks before the event end", () => {
    expect(
      eventUnitCleanupBlockedReason(
        { startsAt: ENDED.startsAt, endsAt: new Date("2027-06-02T00:00:00Z") },
        0,
        NOW,
      ),
    ).toMatch(/nach dem Ende/);
  });

  it("treats the start day as the end for an event without end", () => {
    expect(
      eventUnitCleanupBlockedReason(
        { startsAt: new Date("2027-06-01T08:00:00Z"), endsAt: null },
        0,
        NOW,
      ),
    ).toMatch(/nach dem Ende/);
    expect(
      eventUnitCleanupBlockedReason(
        { startsAt: new Date("2027-05-31T08:00:00Z"), endsAt: null },
        0,
        NOW,
      ),
    ).toBeNull();
  });

  it("blocks while copies are inside", () => {
    expect(eventUnitCleanupBlockedReason(ENDED, 2, NOW)).toMatch(/Spiele/);
  });
});

describe("cleanupEventUnit (#757)", () => {
  it("refuses without an active event unit", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);
    expect(
      await cleanupEventUnit(EVENT_ID, { actorMeepleId: ACTOR, now: NOW }),
    ).toMatchObject({ error: expect.stringContaining("keine aktive") });
  });

  it("refuses before the event has ended and changes nothing", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(
      root({
        event: { ...ENDED, endsAt: new Date("2027-06-05T00:00:00Z") },
      }) as never,
    );
    const result = await cleanupEventUnit(EVENT_ID, {
      actorMeepleId: ACTOR,
      now: NOW,
    });
    expect(result).toMatchObject({ error: expect.stringContaining("Ende") });
    expect(prismaMock.storageUnit.update).not.toHaveBeenCalled();
    expect(prismaMock.storageUnit.delete).not.toHaveBeenCalled();
  });

  it("refuses while copies are still in the tree", async () => {
    prismaMock.gameHolding.count.mockResolvedValueOnce(1);
    const result = await cleanupEventUnit(EVENT_ID, {
      actorMeepleId: ACTOR,
      now: NOW,
    });
    expect(result).toMatchObject({ error: expect.stringContaining("Spiele") });
    expect(prismaMock.storageUnit.delete).not.toHaveBeenCalled();
  });

  it("deletes the event unit when no holding ever pointed at it", async () => {
    const result = await cleanupEventUnit(EVENT_ID, {
      actorMeepleId: ACTOR,
      now: NOW,
    });
    expect(result).toEqual({ success: true, eventUnit: "deleted" });
    expect(prismaMock.storageUnit.delete).toHaveBeenCalledWith({
      where: { id: "root" },
    });
  });

  it("retires the event unit when it has history", async () => {
    prismaMock.gameHolding.count
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(3);
    const result = await cleanupEventUnit(EVENT_ID, {
      actorMeepleId: ACTOR,
      now: NOW,
    });
    expect(result).toEqual({ success: true, eventUnit: "retired" });
    expect(prismaMock.storageUnit.update).toHaveBeenCalledWith({
      where: { id: "root" },
      data: { retiredAt: NOW },
    });
    expect(prismaMock.storageUnit.delete).not.toHaveBeenCalled();
  });

  it("only detaches a permanent unit with a move record", async () => {
    setTree([unit("perm", "root", null, { keeperMeepleId: "k" })]);
    prismaMock.gameHolding.count.mockResolvedValue(0);

    await cleanupEventUnit(EVENT_ID, {
      actorMeepleId: ACTOR,
      decisions: { perm: "delete" },
      now: NOW,
    });

    expect(prismaMock.storageUnitMove.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        unitId: "perm",
        parentUnitId: null,
        keeperMeepleId: "k",
      }),
    });
    expect(prismaMock.storageUnit.update).toHaveBeenCalledWith({
      where: { id: "perm" },
      data: expect.objectContaining({ parentUnitId: null }),
    });
    expect(prismaMock.storageUnit.delete).not.toHaveBeenCalledWith({
      where: { id: "perm" },
    });
  });

  it("deletes an event shelf and re-points its holdings to the event unit", async () => {
    setTree([unit("shelf", "root", EVENT_ID)]);

    await cleanupEventUnit(EVENT_ID, {
      actorMeepleId: ACTOR,
      decisions: { shelf: "delete" },
      now: NOW,
    });

    expect(prismaMock.gameHolding.updateMany).toHaveBeenCalledWith({
      where: { unitId: "shelf" },
      data: { unitId: "root" },
    });
    expect(prismaMock.storageUnit.delete).toHaveBeenCalledWith({
      where: { id: "shelf" },
    });
  });

  it("retires an event shelf and keeps it, defaulting to retire", async () => {
    setTree([unit("shelf", "root", EVENT_ID)]);
    prismaMock.gameHolding.count
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(2);

    const result = await cleanupEventUnit(EVENT_ID, {
      actorMeepleId: ACTOR,
      now: NOW,
    });

    expect(prismaMock.storageUnit.update).toHaveBeenCalledWith({
      where: { id: "shelf" },
      data: { retiredAt: NOW },
    });
    expect(prismaMock.storageUnit.delete).not.toHaveBeenCalledWith({
      where: { id: "shelf" },
    });
    expect(result).toEqual({ success: true, eventUnit: "retired" });
  });

  it("moves a permanent unit out of a deleted event shelf first", async () => {
    setTree([unit("shelf", "root", EVENT_ID), unit("perm", "shelf", null)]);

    await cleanupEventUnit(EVENT_ID, {
      actorMeepleId: ACTOR,
      decisions: { shelf: "delete" },
      now: NOW,
    });

    const order = prismaMock.storageUnit.update.mock.calls.map(
      (call) => call[0].where.id,
    );
    expect(order).toContain("perm");
    expect(prismaMock.storageUnit.delete).toHaveBeenCalledWith({
      where: { id: "shelf" },
    });
  });
});
