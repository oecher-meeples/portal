import { afterEach, describe, expect, it, vi } from "vitest";

// unstable_cache braucht die Next-Laufzeit — im Test direkt durchreichen.
vi.mock("next/cache", () => ({
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));
vi.mock("@/lib/content/content", () => ({ getAllContent: vi.fn() }));
vi.mock("@/lib/events/upcoming", () => ({
  findCalendarUpcomingEvents: vi.fn().mockResolvedValue([]),
}));

const { getCalendarLastUpdated, probeCalendarFeeds } =
  await import("@/lib/content/calendar");

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  delete process.env.PUBLIC_CALENDAR_ICS_URL;
  delete process.env.ICS_FEED_URL_INTERNAL;
});

const okFeed = { ok: true, text: async () => "BEGIN:VCALENDAR\nEND:VCALENDAR" };

describe("getCalendarLastUpdated (#977)", () => {
  it("is null without a configured feed", async () => {
    expect(await getCalendarLastUpdated()).toBeNull();
  });

  it("returns the time of the fetch", async () => {
    process.env.PUBLIC_CALENDAR_ICS_URL = "https://example.org/public.ics";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(okFeed));
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-02T12:00:00Z"));

    expect(await getCalendarLastUpdated()).toBe("2026-12-02T12:00:00.000Z");
  });

  it("is null when the feed cannot be fetched", async () => {
    process.env.PUBLIC_CALENDAR_ICS_URL = "https://example.org/public.ics";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));

    expect(await getCalendarLastUpdated()).toBeNull();
  });
});

describe("probeCalendarFeeds (#977)", () => {
  it("is false without a configured feed", async () => {
    expect(await probeCalendarFeeds()).toBe(false);
  });

  it("is true when every configured feed answers", async () => {
    process.env.PUBLIC_CALENDAR_ICS_URL = "https://example.org/public.ics";
    process.env.ICS_FEED_URL_INTERNAL = "https://example.org/internal.ics";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(okFeed));

    expect(await probeCalendarFeeds()).toBe(true);
  });

  it("is false when one feed is unreachable", async () => {
    process.env.PUBLIC_CALENDAR_ICS_URL = "https://example.org/public.ics";
    process.env.ICS_FEED_URL_INTERNAL = "https://example.org/internal.ics";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string) =>
        url.includes("internal")
          ? Promise.reject(new Error("down"))
          : Promise.resolve(okFeed),
      ),
    );

    expect(await probeCalendarFeeds()).toBe(false);
  });
});
