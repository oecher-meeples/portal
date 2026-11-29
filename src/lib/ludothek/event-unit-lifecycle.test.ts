import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const {
  ensureEventUnit,
  syncEventUnit,
  deleteRetiredEventUnitsWithoutHistory,
  eventUnitHasGames,
} = await import("./event-unit-lifecycle");

const NOW = new Date("2027-05-10T12:00:00Z");
const EVENT = {
  id: "event-123456",
  title: "Spieletag",
  startsAt: new Date("2027-05-20T08:00:00Z"),
};
const LABEL = "Spieletag · 2027-05-20";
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

describe("ensureEventUnit (#273, #718, #738)", () => {
  it("creates the unit with the next box code, title/date label and eventId", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { code: "OM-BOX-0000" },
      { code: "OM-BOX-0001" },
      { code: "OM-BOX-0003" },
    ] as never);
    prismaMock.storageUnit.create.mockResolvedValue({ id: "u" } as never);

    await ensureEventUnit(EVENT);

    expect(prismaMock.storageUnit.create).toHaveBeenCalledWith({
      data: {
        code: "OM-BOX-0002",
        kind: "EVENT",
        label: LABEL,
        eventId: EVENT.id,
      },
    });
  });

  it("finds an existing unit by eventId and keeps its code", async () => {
    const existing = { id: "u", label: LABEL, retiredAt: null };
    prismaMock.storageUnit.findUnique.mockResolvedValue(existing as never);

    const unit = await ensureEventUnit(EVENT);

    expect(unit).toBe(existing);
    expect(prismaMock.storageUnit.findUnique).toHaveBeenCalledWith({
      where: { eventId: EVENT.id },
    });
    expect(prismaMock.storageUnit.create).not.toHaveBeenCalled();
  });

  it("syncs the label after a title or date change without touching the code", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue({
      id: "u",
      label: "Alt · 2027-01-01",
      retiredAt: null,
    } as never);

    await ensureEventUnit(EVENT);

    expect(prismaMock.storageUnit.update).toHaveBeenCalledWith({
      where: { id: "u" },
      data: { label: LABEL, retiredAt: null },
    });
  });

  it("revives a retired unit", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue({
      id: "u",
      label: LABEL,
      retiredAt: NOW,
    } as never);

    await ensureEventUnit(EVENT);

    expect(prismaMock.storageUnit.update).toHaveBeenCalledWith({
      where: { id: "u" },
      data: { label: LABEL, retiredAt: null },
    });
  });
});

describe("syncEventUnit (#718, #755)", () => {
  const base = {
    ...EVENT,
    startsAt: new Date("2027-05-20T00:00:00Z"),
    endsAt: null as Date | null,
    hasClubGames: true,
  };

  it("creates nothing without the club games flag", async () => {
    expect(
      await syncEventUnit(
        { ...base, hasClubGames: false, visibility: "PUBLIC" },
        NOW,
      ),
    ).toBeNull();
    expect(prismaMock.storageUnit.findUnique).not.toHaveBeenCalled();
    expect(prismaMock.storageUnit.create).not.toHaveBeenCalled();
  });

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

describe("eventUnitHasGames (#755)", () => {
  it("is false without an event unit", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);
    expect(await eventUnitHasGames("e", tx)).toEqual({
      hasGames: false,
      unitId: null,
    });
  });

  it("counts open holdings in the unit and its child units", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue({
      id: "unit-event",
    } as never);
    prismaMock.storageUnit.findMany
      .mockResolvedValueOnce([{ id: "shelf" }] as never)
      .mockResolvedValue([]);
    prismaMock.gameHolding.count.mockResolvedValue(2);

    expect(await eventUnitHasGames("e", tx)).toEqual({
      hasGames: true,
      unitId: "unit-event",
    });
    expect(prismaMock.gameHolding.count).toHaveBeenCalledWith({
      where: { unitId: { in: ["unit-event", "shelf"] }, endedAt: null },
    });
  });

  it("is false for an empty tree", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue({ id: "u" } as never);
    expect(await eventUnitHasGames("e", tx)).toEqual({
      hasGames: false,
      unitId: "u",
    });
  });
});
