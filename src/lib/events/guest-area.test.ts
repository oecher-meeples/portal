import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const buildLudothekGamesMock = vi.fn();
vi.mock("@/lib/ludothek/query", () => ({
  buildLudothekGames: (...args: unknown[]) => buildLudothekGamesMock(...args),
}));

const {
  unitOrAncestorAssigned,
  isGameInEventRoom,
  getAttendingExplainers,
  getFreeGamesInRoom,
  getPresentGameCopyIds,
} = await import("./guest-area");

describe("unitOrAncestorAssigned", () => {
  it("is true when the unit itself is assigned", () => {
    const parentById = new Map<string, string | null>([["shelf-1", null]]);
    expect(
      unitOrAncestorAssigned("shelf-1", new Set(["shelf-1"]), parentById),
    ).toBe(true);
  });

  it("is true across two levels (box in an assigned shelf)", () => {
    const parentById = new Map<string, string | null>([
      ["box-1", "shelf-1"],
      ["shelf-1", null],
    ]);
    expect(
      unitOrAncestorAssigned("box-1", new Set(["shelf-1"]), parentById),
    ).toBe(true);
  });

  it("is false for an unassigned shelf", () => {
    const parentById = new Map<string, string | null>([["shelf-2", null]]);
    expect(
      unitOrAncestorAssigned("shelf-2", new Set(["shelf-1"]), parentById),
    ).toBe(false);
  });
});

/** #273: `resolveEventUnitId()` looks up the event's slug, then the
 * `OM-EVENT-{slug}` storage unit by code. `eventUnitId: null` simulates
 * "nobody has checked anything into this event yet". */
function mockEventUnit(eventUnitId: string | null) {
  prismaMock.event.findUnique.mockResolvedValue({ slug: "spieletag" } as never);
  prismaMock.storageUnit.findUnique.mockResolvedValue(
    (eventUnitId ? { id: eventUnitId } : null) as never,
  );
}

beforeEach(() => {
  buildLudothekGamesMock.mockClear();
  prismaMock.storageUnit.findMany.mockResolvedValue([]);
  prismaMock.gameHolding.findMany.mockResolvedValue([]);
  prismaMock.eventLoan.findMany.mockResolvedValue([]);
  mockEventUnit(null);
});

describe("isGameInEventRoom (#273)", () => {
  it("is true for a game directly on the event unit (Stufe 1)", async () => {
    mockEventUnit("event-unit-1");
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { id: "event-unit-1", parentUnitId: null },
    ] as never);
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { gameCopyId: "game-1", unitId: "event-unit-1" },
    ] as never);

    expect(await isGameInEventRoom("game-1", "event-1")).toBe(true);
  });

  it("is true through a two-level chain (shelf hung under the event unit, Stufe 2)", async () => {
    mockEventUnit("event-unit-1");
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { id: "event-unit-1", parentUnitId: null },
      { id: "shelf-1", parentUnitId: "event-unit-1" },
    ] as never);
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { gameCopyId: "game-1", unitId: "shelf-1" },
    ] as never);

    expect(await isGameInEventRoom("game-1", "event-1")).toBe(true);
  });

  it("is false when the event has no unit yet (nobody checked in)", async () => {
    mockEventUnit(null);
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { id: "shelf-2", parentUnitId: null },
    ] as never);
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { gameCopyId: "game-1", unitId: "shelf-2" },
    ] as never);

    expect(await isGameInEventRoom("game-1", "event-1")).toBe(false);
  });

  it("is false for a copy sitting in an unrelated unit", async () => {
    mockEventUnit("event-unit-1");
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { id: "event-unit-1", parentUnitId: null },
      { id: "shelf-2", parentUnitId: null },
    ] as never);
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { gameCopyId: "game-1", unitId: "shelf-2" },
    ] as never);

    expect(await isGameInEventRoom("game-1", "event-1")).toBe(false);
  });
});

describe("getAttendingExplainers", () => {
  it("returns explainers only for the requested game and event", async () => {
    prismaMock.explainerAttendance.findMany.mockResolvedValue([
      {
        meeple: {
          id: "meeple-1",
          displayName: "Lea",
          profilePictureUrl: null,
          profilePictureVisibility: "INTERN",
          explainerGames: [{ level: "BY_HEART" }],
        },
      },
    ] as never);

    const result = await getAttendingExplainers("game-1", "event-1");

    expect(result).toEqual([
      {
        meepleId: "meeple-1",
        displayName: "Lea",
        level: "BY_HEART",
        profilePictureUrl: null,
        contact: {
          mailHref: null,
          telegramHref: null,
          signalHref: null,
          discordHandle: null,
          address: null,
        },
        profileHref: null,
      },
    ]);
    expect(prismaMock.explainerAttendance.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          eventId: "event-1",
          meeple: { explainerGames: { some: { boardGameId: "game-1" } } },
        },
      }),
    );
  });

  it("shows the profile picture only when EVENTS/IMMER visibility allows it (#389)", async () => {
    prismaMock.explainerAttendance.findMany.mockResolvedValue([
      {
        meeple: {
          id: "meeple-1",
          displayName: "Lea",
          profilePictureUrl: "https://blob.example/lea.jpg",
          profilePictureVisibility: "EVENTS",
          explainerGames: [{ level: "BY_HEART" }],
        },
      },
      {
        meeple: {
          id: "meeple-2",
          displayName: "Ben",
          profilePictureUrl: "https://blob.example/ben.jpg",
          profilePictureVisibility: "INTERN",
          explainerGames: [{ level: "WITH_MANUAL" }],
        },
      },
    ] as never);

    const result = await getAttendingExplainers("game-1", "event-1");

    expect(result[0].profilePictureUrl).toBe("https://blob.example/lea.jpg");
    expect(result[1].profilePictureUrl).toBeNull();
  });

  it("exposes contact info and the profile link only when meepleDatenVisibility allows it", async () => {
    prismaMock.explainerAttendance.findMany.mockResolvedValue([
      {
        event: { slug: "spieletreff-1" },
        meeple: {
          id: "meeple-1",
          displayName: "Lea",
          profilePictureUrl: null,
          profilePictureVisibility: "INTERN",
          meepleDatenVisibility: "IMMER",
          telegramHandle: "lea_tg",
          signalHandle: null,
          discordHandle: null,
          address: null,
          shareAddress: false,
          member: { email: "lea@example.com" },
          explainerGames: [{ level: "BY_HEART" }],
        },
      },
      {
        event: { slug: "spieletreff-1" },
        meeple: {
          id: "meeple-2",
          displayName: "Ben",
          profilePictureUrl: null,
          profilePictureVisibility: "INTERN",
          meepleDatenVisibility: "INTERN",
          telegramHandle: "ben_tg",
          signalHandle: null,
          discordHandle: null,
          address: null,
          shareAddress: false,
          member: { email: "ben@example.com" },
          explainerGames: [{ level: "WITH_MANUAL" }],
        },
      },
    ] as never);

    const result = await getAttendingExplainers("game-1", "event-1");

    expect(result[0].contact.telegramHref).toBe("https://t.me/lea_tg");
    expect(result[0].contact.mailHref).toBe("mailto:lea@example.com");
    expect(result[0].profileHref).toBe(
      "/events/spieletreff-1/gast/erklaerbaer/meeple-1",
    );

    expect(result[1].contact.telegramHref).toBeNull();
    expect(result[1].contact.mailHref).toBeNull();
    expect(result[1].profileHref).toBeNull();
  });
});

function ludothekGame(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "game-1",
    slug: "game-1",
    title: "Azul",
    imageUrl: null,
    minPlayers: 2,
    maxPlayers: 4,
    playTimeMinutes: 45,
    weight: 2,
    mechanics: [],
    zustand: "frei",
    isLoanedOut: false,
    responsibleMeepleId: null,
    locationChain: "",
    ...overrides,
  };
}

describe("getFreeGamesInRoom", () => {
  it("ignores zustand, excludes open event loans and filters by player count (#722)", async () => {
    buildLudothekGamesMock.mockImplementation(
      async ({ where }: { where: { id: { in: string[] } } }) =>
        [
          ludothekGame({
            id: "game-1",
            zustand: "ausgeliehen-verfuegbar",
            minPlayers: 2,
            maxPlayers: 4,
          }),
          ludothekGame({ id: "game-2", zustand: "frei" }),
          ludothekGame({
            id: "game-3",
            zustand: "frei",
            minPlayers: 5,
            maxPlayers: 8,
          }),
        ].filter((game) => where.id.in.includes(game.id)),
    );
    mockEventUnit("event-unit-1");
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { id: "event-unit-1", parentUnitId: null },
    ] as never);
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { gameCopyId: "game-1", unitId: "event-unit-1" },
      { gameCopyId: "game-2", unitId: "event-unit-1" },
      { gameCopyId: "game-3", unitId: "event-unit-1" },
    ] as never);
    prismaMock.eventLoan.findMany.mockResolvedValue([
      { gameCopyId: "game-2" },
    ] as never);

    const result = await getFreeGamesInRoom("event-1", {
      players: 3,
      zustand: "frei",
    });

    expect(result.map((g) => g.id)).toEqual(["game-1"]);
    // #526: nur die Exemplare im Raum geladen, nicht der ganze Bestand.
    expect(buildLudothekGamesMock).toHaveBeenCalledWith({
      where: { id: { in: ["game-1", "game-3"] } },
    });
  });

  it("does not load any copies when nothing is in the room", async () => {
    mockEventUnit("event-unit-1");
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { id: "event-unit-1", parentUnitId: null },
      { id: "shelf-elsewhere", parentUnitId: null },
    ] as never);
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { gameCopyId: "game-1", unitId: "shelf-elsewhere" },
    ] as never);

    expect(await getFreeGamesInRoom("event-1", {})).toEqual([]);
    expect(buildLudothekGamesMock).not.toHaveBeenCalled();
  });

  it("returns an empty list when the event has no unit yet", async () => {
    buildLudothekGamesMock.mockResolvedValue([ludothekGame()]);
    mockEventUnit(null);

    const result = await getFreeGamesInRoom("event-1", {});

    expect(result).toEqual([]);
  });
});
