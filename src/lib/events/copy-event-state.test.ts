import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const actorMock = vi.fn();
vi.mock("@/lib/auth/action-guards", () => ({
  findActionActor: (...args: unknown[]) => actorMock(...args),
}));
const testEventMock = vi.fn();
const readTestIdMock = vi.fn();
vi.mock("@/lib/events/event-test-server", () => ({
  findEventTestEvent: () => testEventMock(),
  readEventTestEventId: () => readTestIdMock(),
}));

const { loadCopyEventStates } = await import("./copy-event-state");

const NOW = new Date("2026-12-05T12:00:00Z");
const RUNNING = {
  id: "event-now",
  title: "Spieletag",
  startsAt: new Date("2026-12-05T10:00:00Z"),
  endsAt: new Date("2026-12-06T18:00:00Z"),
};
const PAST = {
  id: "event-old",
  title: "Letzte Woche",
  startsAt: new Date("2026-11-28T10:00:00Z"),
  endsAt: new Date("2026-11-29T18:00:00Z"),
};

function unit(
  id: string,
  event: typeof RUNNING | null = null,
  parentUnitId: string | null = null,
) {
  return { id, event, parentUnitId, retiredAt: null };
}

const load = (canManageGames = false) =>
  loadCopyEventStates(["copy-1"], { canManageGames }, NOW);

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  actorMock.mockResolvedValue({ meeple: { id: "me" } });
  testEventMock.mockResolvedValue(null);
  readTestIdMock.mockResolvedValue(null);
  prismaMock.storageUnit.findMany.mockResolvedValue([
    unit("root-now", RUNNING),
    unit("shelf", null, "root-now"),
    unit("root-old", PAST),
    unit("cellar"),
  ] as never);
  prismaMock.gameHolding.findMany.mockResolvedValue([
    { gameCopyId: "copy-1", unitId: "cellar" },
  ] as never);
  prismaMock.eventLoan.findMany.mockResolvedValue([] as never);
});

describe("loadCopyEventStates (#1045)", () => {
  it("relates a copy elsewhere to the running event", async () => {
    expect((await load()).get("copy-1")).toEqual({
      eventId: "event-now",
      title: "Spieletag",
      inEvent: false,
      onLoan: false,
      canLoan: true,
      canMove: true,
    });
  });

  it("finds a copy on a shelf below the event unit, with its open loan", async () => {
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { gameCopyId: "copy-1", unitId: "shelf" },
    ] as never);
    prismaMock.eventLoan.findMany.mockResolvedValue([
      { gameCopyId: "copy-1", eventId: "event-now" },
    ] as never);

    expect((await load()).get("copy-1")).toMatchObject({
      inEvent: true,
      onLoan: true,
    });
  });

  it("keeps a copy with the event it still sits at, without lending", async () => {
    prismaMock.gameHolding.findMany.mockResolvedValue([
      { gameCopyId: "copy-1", unitId: "root-old" },
    ] as never);

    expect((await load()).get("copy-1")).toMatchObject({
      eventId: "event-old",
      inEvent: true,
      canLoan: false,
    });
  });

  it("grants moving to games:manage without an event right", async () => {
    actorMock.mockResolvedValue(null);

    expect((await load(true)).get("copy-1")).toMatchObject({
      canLoan: false,
      canMove: true,
    });
  });

  it("yields nothing without any right", async () => {
    actorMock.mockResolvedValue(null);

    expect((await load()).size).toBe(0);
  });

  it("yields nothing without an event in its operation window", async () => {
    prismaMock.storageUnit.findMany.mockResolvedValue([
      unit("cellar"),
    ] as never);

    expect((await load()).size).toBe(0);
  });

  it("prefers the simulated event of the event test", async () => {
    testEventMock.mockResolvedValue(PAST);
    readTestIdMock.mockResolvedValue("event-old");

    expect((await load()).get("copy-1")).toMatchObject({
      eventId: "event-old",
      canLoan: true,
    });
  });
});
