import { describe, expect, it } from "vitest";
import {
  clampMinutesToBounds,
  shiftBoundsError,
  shiftBoundsFor,
} from "./shift-bounds";

// 10:00–22:00 Berliner Zeit im Winter (MEZ = UTC+1)
const DAY = {
  date: "2026-12-04T00:00:00.000Z",
  startsAt: "2026-12-04T09:00:00.000Z",
  endsAt: "2026-12-04T21:00:00.000Z",
};

describe("shiftBoundsFor (#920)", () => {
  it("is opening time ±1 h", () => {
    const bounds = shiftBoundsFor(DAY);
    expect([bounds.minMinutes, bounds.maxMinutes]).toEqual([9 * 60, 23 * 60]);
    expect(bounds.start.toISOString()).toBe("2026-12-04T08:00:00.000Z");
    expect(bounds.end.toISOString()).toBe("2026-12-04T22:00:00.000Z");
  });

  it("is capped at the calendar day", () => {
    const bounds = shiftBoundsFor({
      date: "2026-12-04T00:00:00.000Z",
      startsAt: "2026-12-03T23:30:00.000Z", // 00:30 Berlin
      endsAt: "2026-12-04T22:30:00.000Z", // 23:30 Berlin
    });
    expect([bounds.minMinutes, bounds.maxMinutes]).toEqual([0, 1440]);
  });

  it("falls back to the whole day without opening hours", () => {
    const bounds = shiftBoundsFor({ date: DAY.date });
    expect([bounds.minMinutes, bounds.maxMinutes]).toEqual([0, 1440]);
    expect(
      shiftBoundsFor({ ...DAY, startsAt: null, endsAt: null }).maxMinutes,
    ).toBe(1440);
  });

  it("accepts Date values as well", () => {
    const bounds = shiftBoundsFor({
      date: new Date(DAY.date),
      startsAt: new Date(DAY.startsAt),
      endsAt: new Date(DAY.endsAt),
    });
    expect(bounds.minMinutes).toBe(540);
  });
});

describe("shiftBoundsError", () => {
  const bounds = shiftBoundsFor(DAY);

  it("accepts times on the bounds and rejects outside times", () => {
    expect(shiftBoundsError(bounds, bounds.start, bounds.end)).toBeNull();
    expect(
      shiftBoundsError(bounds, new Date("2026-12-04T07:45:00Z"), bounds.end),
    ).toContain("09:00–23:00");
    expect(
      shiftBoundsError(bounds, bounds.start, new Date("2026-12-04T22:15:00Z")),
    ).not.toBeNull();
  });
});

describe("clampMinutesToBounds", () => {
  const bounds = { minMinutes: 540, maxMinutes: 1380 };

  it("shortens ranges that exceed the bounds", () => {
    expect(clampMinutesToBounds([480, 1400], bounds)).toEqual({
      range: [540, 1380],
      clamped: true,
    });
  });

  it("leaves in-range values untouched", () => {
    expect(clampMinutesToBounds([600, 900], bounds)).toEqual({
      range: [600, 900],
      clamped: false,
    });
  });
});
