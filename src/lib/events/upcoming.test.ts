import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

let testEventId: string | null = null;
vi.mock("@/lib/events/event-test-server", () => ({
  readEventTestEventId: async () => testEventId,
  findEventTestEvent: async () =>
    testEventId ? { id: testEventId, title: "Test" } : null,
}));

const {
  findUpcomingEvents,
  findUpcomingEventsVisibleToMembers,
  findUpcomingBringAndBuyEvents,
  isEventInOperationWindow,
  findOpenHelperRequestEvent,
  hasOpenHelperRequest,
  isBringAndBuyMarketOpen,
  isEventCurrentlyRunning,
  isEventRunning,
  isEventRunningAt,
  findCurrentEvent,
  resolveSelectedEventId,
} = await import("./upcoming");

describe("isEventRunningAt", () => {
  const NOW = new Date("2026-08-03T12:00:00Z");

  it("is true when the event has started and has no end date", () => {
    expect(
      isEventRunningAt(
        { startsAt: new Date("2026-08-01T00:00:00Z"), endsAt: null },
        NOW,
      ),
    ).toBe(true);
  });

  it("is false before the event has started", () => {
    expect(
      isEventRunningAt(
        { startsAt: new Date("2026-08-04T00:00:00Z"), endsAt: null },
        NOW,
      ),
    ).toBe(false);
  });

  it("is false once the event has ended", () => {
    expect(
      isEventRunningAt(
        {
          startsAt: new Date("2026-08-01T00:00:00Z"),
          endsAt: new Date("2026-08-02T00:00:00Z"),
        },
        NOW,
      ),
    ).toBe(false);
  });

  it("is true while within a multi-day event's start/end range", () => {
    expect(
      isEventRunningAt(
        {
          startsAt: new Date("2026-08-01T00:00:00Z"),
          endsAt: new Date("2026-08-10T00:00:00Z"),
        },
        NOW,
      ),
    ).toBe(true);
  });
});

describe("isEventCurrentlyRunning", () => {
  const NOW = new Date("2026-08-03T12:00:00Z");

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("is true when the event has started and has no end date", async () => {
    prismaMock.event.findFirst.mockResolvedValue({
      startsAt: new Date("2026-08-01T00:00:00Z"),
      endsAt: null,
    } as never);

    expect(await isEventCurrentlyRunning("event-1")).toBe(true);
  });

  it("is false for an event that hasn't started yet or has already ended", async () => {
    prismaMock.event.findFirst.mockResolvedValue({
      startsAt: new Date("2026-08-10T00:00:00Z"),
      endsAt: null,
    } as never);

    expect(await isEventCurrentlyRunning("event-future-or-past")).toBe(false);
  });

  it("is false for an id that doesn't exist", async () => {
    prismaMock.event.findFirst.mockResolvedValue(null);

    expect(await isEventCurrentlyRunning("missing")).toBe(false);
  });

  it("queries by id only, applying the time window in JS via isEventRunningAt", async () => {
    prismaMock.event.findFirst.mockResolvedValue(null);

    await isEventCurrentlyRunning("event-1");

    expect(prismaMock.event.findFirst).toHaveBeenCalledWith({
      where: { id: "event-1" },
      select: { id: true, startsAt: true, endsAt: true },
    });
  });
});

describe("hasOpenHelperRequest", () => {
  it("is true when an upcoming event is at least in the SEEKING phase", async () => {
    prismaMock.event.findFirst.mockResolvedValue({
      id: "event-1",
      title: "Spieletag",
    } as never);

    expect(await hasOpenHelperRequest()).toBe(true);
    expect(prismaMock.event.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        helperPhase: { in: ["SEEKING", "CONFIRMATION_REQUESTED"] },
      }),
      orderBy: { startsAt: "asc" },
      select: { id: true, title: true },
    });
  });

  it("is false when no upcoming event has an open helper request", async () => {
    prismaMock.event.findFirst.mockResolvedValue(null);

    expect(await hasOpenHelperRequest()).toBe(false);
  });
});

describe("findOpenHelperRequestEvent", () => {
  it("returns the earliest upcoming event with an open helper request", async () => {
    prismaMock.event.findFirst.mockResolvedValue({
      id: "event-1",
      title: "Spieletag",
    } as never);

    const result = await findOpenHelperRequestEvent();

    expect(result).toEqual({ id: "event-1", title: "Spieletag" });
  });

  it("returns null when nothing matches", async () => {
    prismaMock.event.findFirst.mockResolvedValue(null);

    expect(await findOpenHelperRequestEvent()).toBeNull();
  });

  it("does not filter by visibility — an Entwurf-Event in the SEEKING phase still counts", async () => {
    await findOpenHelperRequestEvent();

    expect(prismaMock.event.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.not.objectContaining({ visibility: expect.anything() }),
      }),
    );
  });
});

describe("findUpcomingEvents", () => {
  it("returns no events when nothing upcoming is found", async () => {
    prismaMock.event.findMany.mockResolvedValue([]);

    expect(await findUpcomingEvents()).toEqual([]);
  });

  it("returns whichever events the query resolves, in that order", async () => {
    const ordered = [
      { id: "event-soon", title: "Spieleabend" },
      { id: "event-later", title: "Turnier" },
    ];
    prismaMock.event.findMany.mockResolvedValue(ordered as never);

    expect(await findUpcomingEvents()).toEqual(ordered);
  });

  it("sorts ascending by start time, earliest event first", async () => {
    await findUpcomingEvents();

    expect(prismaMock.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { startsAt: "asc" } }),
    );
  });

  it("defaults to selecting just id and title when no select is given", async () => {
    prismaMock.event.findMany.mockResolvedValue([]);

    await findUpcomingEvents();

    expect(prismaMock.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ select: { id: true, title: true } }),
    );
  });

  it("forwards a custom select shape instead of the default", async () => {
    prismaMock.event.findMany.mockResolvedValue([]);

    await findUpcomingEvents({ id: true, slug: true, startsAt: true });

    expect(prismaMock.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: { id: true, slug: true, startsAt: true },
      }),
    );
  });
});

describe("findUpcomingEventsVisibleToMembers", () => {
  it("includes non-Entwurf events, or Entwurf events in the SEEKING phase", async () => {
    prismaMock.event.findMany.mockResolvedValue([]);

    await findUpcomingEventsVisibleToMembers();

    expect(prismaMock.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            {
              OR: [
                { visibility: { not: "DRAFT" } },
                { helperPhase: { in: ["SEEKING", "CONFIRMATION_REQUESTED"] } },
              ],
            },
          ]),
        }),
      }),
    );
  });
});

describe("isBringAndBuyMarketOpen", () => {
  const NOW = new Date("2026-08-25T12:00:00Z");

  it("is false when the event has no Bring&Buy market", () => {
    expect(
      isBringAndBuyMarketOpen(
        {
          hasBringAndBuyMarket: false,
          startsAt: new Date("2026-08-26T10:00:00Z"),
          endsAt: null,
        },
        NOW,
      ),
    ).toBe(false);
  });

  it("is true when the event starts within the next 30 days", () => {
    expect(
      isBringAndBuyMarketOpen(
        {
          hasBringAndBuyMarket: true,
          startsAt: new Date("2026-09-20T10:00:00Z"),
          endsAt: null,
        },
        NOW,
      ),
    ).toBe(true);
  });

  it("is false when the event starts more than 30 days from now", () => {
    expect(
      isBringAndBuyMarketOpen(
        {
          hasBringAndBuyMarket: true,
          startsAt: new Date("2026-09-26T10:00:00Z"),
          endsAt: null,
        },
        NOW,
      ),
    ).toBe(false);
  });

  it("is true right at the 30-day boundary", () => {
    expect(
      isBringAndBuyMarketOpen(
        {
          hasBringAndBuyMarket: true,
          startsAt: new Date("2026-09-24T12:00:00Z"),
          endsAt: null,
        },
        NOW,
      ),
    ).toBe(true);
  });

  it("is false when the event has already ended", () => {
    expect(
      isBringAndBuyMarketOpen(
        {
          hasBringAndBuyMarket: true,
          startsAt: new Date("2026-08-20T10:00:00Z"),
          endsAt: new Date("2026-08-20T18:00:00Z"),
        },
        NOW,
      ),
    ).toBe(false);
  });

  it("is true for an ongoing multi-day event that hasn't ended", () => {
    expect(
      isBringAndBuyMarketOpen(
        {
          hasBringAndBuyMarket: true,
          startsAt: new Date("2026-08-20T10:00:00Z"),
          endsAt: new Date("2026-08-27T18:00:00Z"),
        },
        NOW,
      ),
    ).toBe(true);
  });
});

describe("findUpcomingBringAndBuyEvents", () => {
  it("queries only events with the flag, within the 30-day window, not ended", async () => {
    const NOW = new Date("2026-08-25T12:00:00Z");
    prismaMock.event.findMany.mockResolvedValue([]);

    await findUpcomingBringAndBuyEvents(undefined, NOW);

    expect(prismaMock.event.findMany).toHaveBeenCalledWith({
      where: {
        hasBringAndBuyMarket: true,
        startsAt: { lte: new Date("2026-09-24T12:00:00Z") },
        OR: [{ endsAt: null }, { endsAt: { gte: NOW } }],
      },
      orderBy: { startsAt: "asc" },
      select: { id: true, title: true },
    });
  });

  it("forwards a custom select shape instead of the default", async () => {
    prismaMock.event.findMany.mockResolvedValue([]);

    await findUpcomingBringAndBuyEvents({ id: true, slug: true });

    expect(prismaMock.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ select: { id: true, slug: true } }),
    );
  });
});

describe("resolveSelectedEventId", () => {
  it("returns null when there is no event at all", () => {
    expect(resolveSelectedEventId([], undefined)).toBeNull();
    expect(resolveSelectedEventId([], "any-id")).toBeNull();
  });

  it("falls back to the first (soonest) event when nothing was requested", () => {
    const events = [{ id: "event-soon" }, { id: "event-later" }];

    expect(resolveSelectedEventId(events, undefined)).toBe("event-soon");
  });

  it("picks the requested event when it exists among the upcoming ones", () => {
    const events = [{ id: "event-soon" }, { id: "event-later" }];

    expect(resolveSelectedEventId(events, "event-later")).toBe("event-later");
  });

  it("falls back to the first event when the requested id is not among the upcoming ones", () => {
    // E.g. a bookmarked link to an event that has since ended.
    const events = [{ id: "event-soon" }, { id: "event-later" }];

    expect(resolveSelectedEventId(events, "event-long-past")).toBe(
      "event-soon",
    );
  });

  it("treats an empty string request the same as no request", () => {
    const events = [{ id: "event-soon" }];

    expect(resolveSelectedEventId(events, "")).toBe("event-soon");
  });
});

const NOW_W = new Date("2027-05-10T12:00:00Z");
const daysFromNow = (days: number, extraMs = 0) =>
  new Date(NOW_W.getTime() + days * 86_400_000 + extraMs);

describe("isEventInOperationWindow (#737)", () => {
  it("opens exactly 30 days before the start", () => {
    const at = (days: number, extraMs = 0) => ({
      startsAt: daysFromNow(days, extraMs),
      endsAt: daysFromNow(days + 1),
    });
    expect(isEventInOperationWindow(at(30), NOW_W)).toBe(true);
    expect(isEventInOperationWindow(at(30, 1), NOW_W)).toBe(false);
    expect(isEventInOperationWindow(at(31), NOW_W)).toBe(false);
  });

  it("closes 14 days after the end", () => {
    const endedDaysAgo = (days: number, extraMs = 0) => ({
      startsAt: daysFromNow(-days - 1),
      endsAt: daysFromNow(-days, extraMs),
    });
    expect(isEventInOperationWindow(endedDaysAgo(14), NOW_W)).toBe(true);
    expect(isEventInOperationWindow(endedDaysAgo(14, -1), NOW_W)).toBe(false);
    expect(isEventInOperationWindow(endedDaysAgo(15), NOW_W)).toBe(false);
  });

  it("uses the start as end when there is no end date", () => {
    const base = (days: number) => ({
      startsAt: daysFromNow(days),
      endsAt: null,
    });
    expect(isEventInOperationWindow(base(-14), NOW_W)).toBe(true);
    expect(isEventInOperationWindow(base(-15), NOW_W)).toBe(false);
  });

  it("stays stricter than running for loans", () => {
    const upcoming = { startsAt: daysFromNow(10), endsAt: daysFromNow(11) };
    expect(isEventInOperationWindow(upcoming, NOW_W)).toBe(true);
    expect(isEventRunningAt(upcoming, NOW_W)).toBe(false);
  });
});

describe("Event-Test-Flag (#742)", () => {
  const past = {
    id: "e-old",
    startsAt: new Date("2020-01-01T10:00:00Z"),
    endsAt: new Date("2020-01-01T12:00:00Z"),
  };

  afterEach(() => {
    testEventId = null;
  });

  it("treats the flagged event as running although it is not", async () => {
    expect(await isEventRunning(past)).toBe(false);
    testEventId = "e-old";
    expect(await isEventRunning(past)).toBe(true);
  });

  it("does not affect other events", async () => {
    testEventId = "other";
    expect(await isEventRunning(past)).toBe(false);
  });

  it("makes isEventCurrentlyRunning true for the flagged event", async () => {
    testEventId = "e-old";
    prismaMock.event.findFirst.mockResolvedValue(past as never);
    expect(await isEventCurrentlyRunning("e-old")).toBe(true);
  });

  it("findCurrentEvent returns the flagged event without a time query", async () => {
    testEventId = "e-old";
    prismaMock.event.findFirst.mockClear();
    expect(await findCurrentEvent()).toEqual({ id: "e-old" });
    expect(prismaMock.event.findFirst).not.toHaveBeenCalled();
  });
});
