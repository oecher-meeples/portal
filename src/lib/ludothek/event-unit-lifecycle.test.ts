import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const {
  ensureEventUnit,
  syncEventUnit,
  cleanupEventUnitIfEmpty,
  cleanupEventUnitAfterLeave,
  deleteRetiredEventUnitsWithoutHistory,
} = await import("./event-unit-lifecycle");

const NOW = new Date("2027-05-10T12:00:00Z");
const EVENT = {
  id: "event-123456",
  title: "Spieletag",
  startsAt: new Date("2027-05-20T08:00:00Z"),
};
const CODE = "OM-EVENT-spieletag-2027-05-20";
const ACTOR = "meeple-1";
const tx = prismaMock as never;

function eventUnit(overrides: Record<string, unknown> = {}) {
  return {
    id: "unit-event",
    kind: "EVENT",
    eventId: EVENT.id,
    retiredAt: null,
    event: { startsAt: new Date("2027-05-10T08:00:00Z") },
    ...overrides,
  };
}

beforeEach(() => {
  prismaMock.storageUnit.findMany.mockResolvedValue([]);
  prismaMock.gameHolding.count.mockResolvedValue(0);
});

describe("ensureEventUnit (#273, #718)", () => {
  it("creates the unit with the title-and-day code and the eventId", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);
    prismaMock.storageUnit.create.mockResolvedValue({ id: "u" } as never);

    await ensureEventUnit(EVENT);

    expect(prismaMock.storageUnit.create).toHaveBeenCalledWith({
      data: {
        code: CODE,
        kind: "EVENT",
        label: "Spieletag",
        eventId: EVENT.id,
      },
    });
  });

  it("finds an existing unit by eventId even after a title and date change", async () => {
    const existing = { id: "u", label: "Spieletag", retiredAt: null };
    prismaMock.storageUnit.findUnique.mockResolvedValue(existing as never);

    const unit = await ensureEventUnit({
      ...EVENT,
      title: "Spieletag",
      startsAt: new Date("2027-06-01T08:00:00Z"),
    });

    expect(unit).toBe(existing);
    expect(prismaMock.storageUnit.findUnique).toHaveBeenCalledWith({
      where: { eventId: EVENT.id },
    });
    expect(prismaMock.storageUnit.create).not.toHaveBeenCalled();
  });

  it("syncs the label to the event title", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue({
      id: "u",
      label: "Alt",
      retiredAt: null,
    } as never);

    await ensureEventUnit(EVENT);

    expect(prismaMock.storageUnit.update).toHaveBeenCalledWith({
      where: { id: "u" },
      data: { label: "Spieletag", retiredAt: null },
    });
  });

  it("revives a retired unit", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue({
      id: "u",
      label: "Spieletag",
      retiredAt: NOW,
    } as never);

    await ensureEventUnit(EVENT);

    expect(prismaMock.storageUnit.update).toHaveBeenCalledWith({
      where: { id: "u" },
      data: { label: "Spieletag", retiredAt: null },
    });
  });

  it("adopts an orphaned unit that still carries the code", async () => {
    prismaMock.storageUnit.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "orphan", eventId: null } as never);

    await ensureEventUnit(EVENT);

    expect(prismaMock.storageUnit.update).toHaveBeenCalledWith({
      where: { id: "orphan" },
      data: expect.objectContaining({ eventId: EVENT.id }),
    });
  });

  it("uses a suffixed code if another event's unit holds the code", async () => {
    prismaMock.storageUnit.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "x", eventId: "other" } as never);

    await ensureEventUnit(EVENT);

    expect(prismaMock.storageUnit.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ code: `${CODE}-123456` }),
    });
  });
});

describe("syncEventUnit (#718)", () => {
  const base = {
    ...EVENT,
    startsAt: new Date("2027-05-20T00:00:00Z"),
    endsAt: null as Date | null,
  };

  it("creates nothing for a draft", async () => {
    expect(
      await syncEventUnit({ ...base, visibility: "DRAFT" }, NOW),
    ).toBeNull();
    expect(prismaMock.storageUnit.create).not.toHaveBeenCalled();
  });

  it("creates nothing once the follow-up window has passed", async () => {
    const startsAt = new Date("2027-04-20T00:00:00Z");
    const endsAt = new Date("2027-04-21T00:00:00Z");
    await syncEventUnit(
      { ...base, startsAt, endsAt, visibility: "PUBLIC" },
      NOW,
    );
    expect(prismaMock.storageUnit.findUnique).not.toHaveBeenCalled();
  });

  it("still creates the unit during the follow-up window", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);
    prismaMock.storageUnit.create.mockResolvedValue({ id: "u" } as never);
    const startsAt = new Date("2027-05-08T00:00:00Z");
    const endsAt = new Date("2027-05-09T00:00:00Z");
    await syncEventUnit(
      { ...base, startsAt, endsAt, visibility: "PUBLIC" },
      NOW,
    );
    expect(prismaMock.storageUnit.create).toHaveBeenCalled();
  });

  it("ensures the unit once the event leaves draft", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);
    prismaMock.storageUnit.create.mockResolvedValue({ id: "u" } as never);

    await syncEventUnit({ ...base, visibility: "INTERNAL" }, NOW);

    expect(prismaMock.storageUnit.create).toHaveBeenCalled();
  });
});

describe("cleanupEventUnitIfEmpty (#718)", () => {
  it("keeps the unit before the event has started", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(
      eventUnit({
        event: { startsAt: new Date("2027-05-11T00:00:00Z") },
      }) as never,
    );

    expect(await cleanupEventUnitIfEmpty(tx, "unit-event", ACTOR, NOW)).toBe(
      "kept",
    );
    expect(prismaMock.storageUnit.delete).not.toHaveBeenCalled();
  });

  it("keeps the unit while a game is still in the tree", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(eventUnit() as never);
    prismaMock.gameHolding.count.mockResolvedValueOnce(1);

    expect(await cleanupEventUnitIfEmpty(tx, "unit-event", ACTOR, NOW)).toBe(
      "kept",
    );
    expect(prismaMock.storageUnit.delete).not.toHaveBeenCalled();
    expect(prismaMock.storageUnit.update).not.toHaveBeenCalled();
  });

  it("hard-deletes an empty unit without history", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(eventUnit() as never);
    prismaMock.gameHolding.count
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(0);

    expect(await cleanupEventUnitIfEmpty(tx, "unit-event", ACTOR, NOW)).toBe(
      "deleted",
    );
    expect(prismaMock.storageUnit.delete).toHaveBeenCalledWith({
      where: { id: "unit-event" },
    });
  });

  it("retires an empty unit that still has history", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(eventUnit() as never);
    prismaMock.gameHolding.count
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(5);

    expect(await cleanupEventUnitIfEmpty(tx, "unit-event", ACTOR, NOW)).toBe(
      "retired",
    );
    expect(prismaMock.storageUnit.update).toHaveBeenCalledWith({
      where: { id: "unit-event" },
      data: { retiredAt: NOW },
    });
    expect(prismaMock.storageUnit.delete).not.toHaveBeenCalled();
  });

  it("detaches hanging empty child units with a move record", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(eventUnit() as never);
    prismaMock.storageUnit.findMany
      .mockResolvedValueOnce([{ id: "shelf" }] as never)
      .mockResolvedValueOnce([] as never)
      .mockResolvedValueOnce([
        { id: "shelf", keeperMeepleId: "k", locationNote: "n" },
      ] as never);
    prismaMock.gameHolding.count
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(0);

    await cleanupEventUnitIfEmpty(tx, "unit-event", ACTOR, NOW);

    expect(prismaMock.storageUnitMove.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        unitId: "shelf",
        parentUnitId: null,
        keeperMeepleId: "k",
        recordedByMeepleId: ACTOR,
      }),
    });
    expect(prismaMock.storageUnit.update).toHaveBeenCalledWith({
      where: { id: "shelf" },
      data: { keeperMeepleId: "k", parentUnitId: null, locationNote: "n" },
    });
  });

  it("counts games below child units as still inside", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(eventUnit() as never);
    prismaMock.storageUnit.findMany
      .mockResolvedValueOnce([{ id: "shelf" }] as never)
      .mockResolvedValueOnce([] as never);
    prismaMock.gameHolding.count.mockResolvedValueOnce(2);

    await cleanupEventUnitIfEmpty(tx, "unit-event", ACTOR, NOW);

    expect(prismaMock.gameHolding.count).toHaveBeenCalledWith({
      where: { unitId: { in: ["unit-event", "shelf"] }, endedAt: null },
    });
    expect(prismaMock.storageUnit.delete).not.toHaveBeenCalled();
  });

  it("ignores non-event and retired units", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(
      eventUnit({ kind: "BOX" }) as never,
    );
    expect(await cleanupEventUnitIfEmpty(tx, "x", ACTOR, NOW)).toBe("kept");

    prismaMock.storageUnit.findUnique.mockResolvedValue(
      eventUnit({ retiredAt: NOW }) as never,
    );
    expect(await cleanupEventUnitIfEmpty(tx, "x", ACTOR, NOW)).toBe("kept");
  });
});

describe("cleanupEventUnitAfterLeave (#718)", () => {
  it("does nothing when the previous unit is not below an event unit", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue({
      kind: "BOX",
      eventId: null,
      parentUnitId: null,
    } as never);

    await cleanupEventUnitAfterLeave(tx, "box", ACTOR);

    expect(prismaMock.gameHolding.count).not.toHaveBeenCalled();
  });

  it("walks up from a shelf to the event unit and cleans up", async () => {
    prismaMock.storageUnit.findUnique
      .mockResolvedValueOnce({
        kind: "BOX",
        eventId: null,
        parentUnitId: "unit-event",
      } as never)
      .mockResolvedValueOnce({
        kind: "EVENT",
        eventId: EVENT.id,
        parentUnitId: null,
      } as never)
      .mockResolvedValueOnce(
        eventUnit({ event: { startsAt: new Date("2020-01-01") } }) as never,
      );
    prismaMock.gameHolding.count.mockResolvedValueOnce(1);

    await cleanupEventUnitAfterLeave(tx, "box", ACTOR);

    expect(prismaMock.gameHolding.count).toHaveBeenCalled();
  });

  it("does nothing without a previous unit", async () => {
    await cleanupEventUnitAfterLeave(tx, null, ACTOR);
    expect(prismaMock.storageUnit.findUnique).not.toHaveBeenCalled();
  });
});

describe("deleteRetiredEventUnitsWithoutHistory (#718)", () => {
  it("deletes retired EVENT units that no holding points at", async () => {
    prismaMock.storageUnit.deleteMany.mockResolvedValue({ count: 2 } as never);

    expect(await deleteRetiredEventUnitsWithoutHistory()).toEqual({
      deleted: 2,
    });
    expect(prismaMock.storageUnit.deleteMany).toHaveBeenCalledWith({
      where: {
        kind: "EVENT",
        retiredAt: { not: null },
        holdings: { none: {} },
      },
    });
  });
});
