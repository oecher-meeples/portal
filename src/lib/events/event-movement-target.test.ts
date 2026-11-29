import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { pickMovementEvent, findMovementEventUnit } =
  await import("./event-movement-target");

const NOW = new Date("2027-05-10T12:00:00Z");
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const ev = (id: string, startsAt: Date, endsAt: Date | null) => ({
  id,
  startsAt,
  endsAt,
});

describe("pickMovementEvent (#718)", () => {
  const running = ev("running", day("2027-05-10"), day("2027-05-11"));
  const next = ev("next", day("2027-06-01"), day("2027-06-02"));
  const later = ev("later", day("2027-06-05"), day("2027-06-06"));
  const lastEnded = ev("last", day("2027-04-30"), day("2027-05-01"));
  const olderEnded = ev("older", day("2027-04-20"), day("2027-04-21"));

  it("prefers the running event", () => {
    expect(pickMovementEvent([next, running, lastEnded], NOW)?.id).toBe(
      "running",
    );
  });

  it("then the next upcoming event", () => {
    expect(pickMovementEvent([later, next, lastEnded], NOW)?.id).toBe("next");
  });

  it("then the most recently ended event", () => {
    expect(pickMovementEvent([olderEnded, lastEnded], NOW)?.id).toBe("last");
  });

  it("ignores events outside the operation window", () => {
    const tooFar = ev("far", day("2027-07-01"), day("2027-07-02"));
    const tooOld = ev("old", day("2027-03-01"), day("2027-03-02"));
    expect(pickMovementEvent([tooFar, tooOld], NOW)).toBeNull();
  });

  it("returns null without candidates", () => {
    expect(pickMovementEvent([], NOW)).toBeNull();
  });
});

describe("findMovementEventUnit (#718)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns the event with its unit id", async () => {
    prismaMock.storageUnit.findMany.mockResolvedValue([
      {
        id: "unit-1",
        event: {
          id: "e1",
          title: "Spieletag",
          startsAt: new Date(),
          endsAt: null,
        },
      },
    ] as never);

    expect(await findMovementEventUnit()).toEqual({
      eventId: "e1",
      title: "Spieletag",
      unitId: "unit-1",
    });
  });

  it("returns null when no event unit exists", async () => {
    prismaMock.storageUnit.findMany.mockResolvedValue([]);
    expect(await findMovementEventUnit()).toBeNull();
  });
});

describe("loadEventMovement (#718)", () => {
  it("combines the event unit, Unsortiert and the preview", async () => {
    vi.resetModules();
    vi.doMock("@/lib/ludothek/holdings", () => ({
      ensureUnsortiertUnit: async () => ({ id: "unit-uns" }),
    }));
    vi.doMock("@/lib/events/event-unit-relocation", () => ({
      previewDirectEventGamesMove: async () => ({
        movableCount: 2,
        skippedOnLoan: [],
      }),
    }));
    prismaMock.storageUnit.findMany.mockResolvedValue([
      {
        id: "unit-1",
        event: {
          id: "e1",
          title: "Spieletag",
          startsAt: new Date(),
          endsAt: null,
        },
      },
    ] as never);
    const { loadEventMovement } = await import("./event-movement-target");

    expect(await loadEventMovement()).toEqual({
      eventId: "e1",
      eventTitle: "Spieletag",
      eventUnitId: "unit-1",
      unsortiertUnitId: "unit-uns",
      movableCount: 2,
      skippedOnLoan: [],
    });
  });
});
