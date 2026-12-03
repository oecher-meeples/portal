import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

// unstable_cache braucht die Next-Laufzeit — im Test direkt durchreichen.
vi.mock("next/cache", () => ({
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));
const getUpcomingEventsMock = vi.fn();
vi.mock("@/lib/content/content", () => ({
  getAllContent: vi.fn(),
  findPublishedPostSlugs: vi.fn().mockResolvedValue(new Set()),
  getUpcomingEvents: (...args: unknown[]) => getUpcomingEventsMock(...args),
}));
vi.mock("@/lib/events/upcoming", () => ({
  findCalendarUpcomingEvents: vi.fn().mockResolvedValue([]),
}));

const { getUpcomingEventsWithCalendar } =
  await import("@/lib/content/calendar");

const FIXTURE = fs.readFileSync(
  path.join(__dirname, "..", "__fixtures__", "calendar.ics"),
  "utf-8",
);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  delete process.env.PUBLIC_CALENDAR_ICS_URL;
});

const post = (slug: string, date: string) => ({
  slug,
  type: "termin" as const,
  title: slug,
  excerpt: "",
  body: "",
  date,
});

function setup() {
  process.env.PUBLIC_CALENDAR_ICS_URL = "https://example.org/public.ics";
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, text: async () => FIXTURE }),
  );
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-07-01T00:00:00Z"));
}

describe("getUpcomingEventsWithCalendar (#982)", () => {
  it("merges Termin-Beiträge and calendar events, nearest first, limited to the count", async () => {
    setup();
    getUpcomingEventsMock.mockResolvedValue([
      post("beitrag-spaet", "2026-12-24"),
      post("beitrag-frueh", "2026-07-15"),
    ]);

    const result = await getUpcomingEventsWithCalendar(3);

    expect(result.map((event) => event.date)).toEqual([
      "2026-07-15",
      "2026-08-10",
      expect.any(String),
    ]);
    expect(result).toHaveLength(3);
    expect(
      result.some((event) => event.slug === "beitrag-frueh"),
    ).toBe(true);
  });

  it("asks the posts query for as many events as the count", async () => {
    setup();
    getUpcomingEventsMock.mockResolvedValue([]);

    await getUpcomingEventsWithCalendar(5);

    expect(getUpcomingEventsMock).toHaveBeenCalledWith(5);
  });

  it("shows an event once when a post exists for the calendar event", async () => {
    setup();
    getUpcomingEventsMock.mockResolvedValue([]);
    const [first] = await getUpcomingEventsWithCalendar(1);
    getUpcomingEventsMock.mockResolvedValue([
      post(first.slug, first.date),
    ]);

    const result = await getUpcomingEventsWithCalendar(10);

    expect(result.filter((event) => event.slug === first.slug)).toHaveLength(
      1,
    );
  });
});
