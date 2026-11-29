import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/ludothek/query", () => ({ buildLudothekGames: vi.fn() }));

const { getGuestCopyAvailability, getPresentGameCopyIds } =
  await import("./guest-area");

/** `resolveEventUnitId()` findet die Event-Einheit über `eventId` (#718);
 * `null` simuliert „noch keine Einheit". */
function mockEventUnit(eventUnitId: string | null) {
  prismaMock.storageUnit.findUnique.mockResolvedValue(
    (eventUnitId ? { id: eventUnitId } : null) as never,
  );
}

beforeEach(() => {
  prismaMock.storageUnit.findMany.mockResolvedValue([]);
  prismaMock.gameHolding.findMany.mockResolvedValue([]);
  prismaMock.eventLoan.findMany.mockResolvedValue([]);
  mockEventUnit(null);
});

describe("getGuestCopyAvailability (#273)", () => {
  const COPIES = [
    { id: "copy-1", zustand: "frei" as const },
    { id: "copy-2", zustand: "ausgeliehen-verfuegbar" as const },
  ];

  it("returns a plain count without an event", async () => {
    const result = await getGuestCopyAvailability(COPIES, null);

    expect(result).toEqual({ kind: "plain", total: 2 });
    expect(prismaMock.storageUnit.findUnique).not.toHaveBeenCalled();
  });

  it("returns a plain count of zero for an empty title", async () => {
    const result = await getGuestCopyAvailability([], "event-1");

    expect(result).toEqual({ kind: "plain", total: 0 });
  });

  it("computes X von Y for copies on the event's collection unit (Stufe 1)", async () => {
    mockEventUnit("event-unit-1");
    prismaMock.eventLoan.findMany.mockResolvedValue([
      { gameCopyId: "copy-2" },
    ] as never);
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { id: "event-unit-1", parentUnitId: null, label: "Spieletag" },
    ] as never);
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { gameCopyId: "copy-1", unitId: "event-unit-1" },
      { gameCopyId: "copy-2", unitId: "event-unit-1" },
    ] as never);

    const result = await getGuestCopyAvailability(COPIES, "event-1");

    expect(result).toEqual({
      kind: "event",
      total: 2,
      inRoom: 2,
      available: 1,
      nextReturnAt: null,
      shelfLabels: ["Spieletag"],
    });
  });

  it("shows the shelf's own label once it was moved out of the collection unit (Stufe 2)", async () => {
    mockEventUnit("event-unit-1");
    prismaMock.eventLoan.findMany.mockResolvedValue([
      { gameCopyId: "copy-2" },
    ] as never);
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { id: "event-unit-1", parentUnitId: null, label: "Spieletag" },
      { id: "shelf-1", parentUnitId: "event-unit-1", label: "Regal A" },
    ] as never);
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { gameCopyId: "copy-1", unitId: "shelf-1" },
      { gameCopyId: "copy-2", unitId: "shelf-1" },
    ] as never);

    const result = await getGuestCopyAvailability(COPIES, "event-1");

    expect(result).toEqual({
      kind: "event",
      total: 2,
      inRoom: 2,
      available: 1,
      nextReturnAt: null,
      shelfLabels: ["Regal A"],
    });
  });

  it("does not count copies outside the event unit's tree", async () => {
    mockEventUnit("event-unit-1");
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { id: "event-unit-1", parentUnitId: null, label: "Spieletag" },
      { id: "shelf-2", parentUnitId: null, label: "Regal B" },
    ] as never);
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { gameCopyId: "copy-1", unitId: "event-unit-1" },
      { gameCopyId: "copy-2", unitId: "shelf-2" },
    ] as never);

    const result = await getGuestCopyAvailability(COPIES, "event-1");

    expect(result).toEqual({
      kind: "event",
      total: 2,
      inRoom: 1,
      available: 1,
      nextReturnAt: null,
      shelfLabels: ["Spieletag"],
    });
  });

  it("falls back to a plain count when the event has no unit yet", async () => {
    mockEventUnit(null);
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { id: "shelf-2", parentUnitId: null, label: "Regal B" },
    ] as never);
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { gameCopyId: "copy-1", unitId: "shelf-2" },
    ] as never);

    const result = await getGuestCopyAvailability(COPIES, "event-1");

    expect(result).toEqual({ kind: "plain", total: 2 });
  });
});

describe("getPresentGameCopyIds (#273)", () => {
  it("returns an empty set when the event has no unit yet", async () => {
    mockEventUnit(null);

    const result = await getPresentGameCopyIds("event-1");

    expect(result).toEqual(new Set());
  });

  it("includes copies directly on the event unit and on a nested shelf", async () => {
    mockEventUnit("event-unit-1");
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { id: "event-unit-1", parentUnitId: null },
      { id: "shelf-1", parentUnitId: "event-unit-1" },
      { id: "shelf-2", parentUnitId: null },
    ] as never);
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { gameCopyId: "copy-1", unitId: "event-unit-1" },
      { gameCopyId: "copy-2", unitId: "shelf-1" },
      { gameCopyId: "copy-3", unitId: "shelf-2" },
    ] as never);

    const result = await getPresentGameCopyIds("event-1");

    expect(result).toEqual(new Set(["copy-1", "copy-2"]));
  });
});

describe("getGuestCopyAvailability — event loans (#722)", () => {
  const COPIES = [
    { id: "copy-1", zustand: "frei" as const },
    { id: "copy-2", zustand: "frei" as const },
  ];

  function placeCopiesInRoom() {
    mockEventUnit("event-unit-1");
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { id: "event-unit-1", parentUnitId: null, label: "Spieletag" },
    ] as never);
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { gameCopyId: "copy-1", unitId: "event-unit-1" },
      { gameCopyId: "copy-2", unitId: "event-unit-1" },
    ] as never);
  }

  it("treats a copy with an open event loan as unavailable despite zustand frei", async () => {
    placeCopiesInRoom();
    prismaMock.eventLoan.findMany.mockResolvedValue([
      { gameCopyId: "copy-1" },
      { gameCopyId: "copy-2" },
    ] as never);

    const result = await getGuestCopyAvailability(COPIES, "event-1");

    expect(result).toMatchObject({ kind: "event", inRoom: 2, available: 0 });
  });

  it("predicts the earliest return of the loaned copies", async () => {
    placeCopiesInRoom();
    const issuedAt = new Date("2027-05-10T10:00:00Z");
    const MIN = 60_000;
    prismaMock.eventLoan.findMany
      .mockResolvedValueOnce([{ gameCopyId: "copy-1" }] as never)
      .mockResolvedValueOnce([
        { id: "l1", boardGameId: "bg-1", issuedAt },
      ] as never)
      .mockResolvedValueOnce([
        {
          boardGameId: "bg-1",
          issuedAt,
          returnedAt: new Date(+issuedAt + 30 * MIN),
        },
        {
          boardGameId: "bg-1",
          issuedAt,
          returnedAt: new Date(+issuedAt + 50 * MIN),
        },
      ] as never);

    const result = await getGuestCopyAvailability(COPIES, "event-1");

    expect(result).toMatchObject({
      available: 1,
      nextReturnAt: new Date(+issuedAt + 40 * MIN),
    });
  });

  it("has no prediction without enough history", async () => {
    placeCopiesInRoom();
    prismaMock.eventLoan.findMany
      .mockResolvedValueOnce([{ gameCopyId: "copy-1" }] as never)
      .mockResolvedValueOnce([
        { id: "l1", boardGameId: "bg-1", issuedAt: new Date() },
      ] as never)
      .mockResolvedValueOnce([] as never);

    const result = await getGuestCopyAvailability(COPIES, "event-1");

    expect(result).toMatchObject({ available: 1, nextReturnAt: null });
  });
});
