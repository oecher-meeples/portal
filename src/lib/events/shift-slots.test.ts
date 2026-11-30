import { describe, expect, it } from "vitest";
import {
  boundaryIndex,
  buildDayShiftBoundaries,
  buildShiftBoundaries,
  findFirstFreeShift,
  isValidShiftSize,
  isWholeShiftRange,
  roundToNearestHour,
} from "./shift-slots";

const at = (hour: number, minute = 0) =>
  new Date(Date.UTC(2026, 9, 10, hour, minute));
const hours = (dates: Date[]) =>
  dates.map((d) => d.getUTCHours() + d.getUTCMinutes() / 60);

describe("roundToNearestHour (#768)", () => {
  it("rounds down below :30 and up from :30", () => {
    expect(roundToNearestHour(at(17, 29))).toEqual(at(17));
    expect(roundToNearestHour(at(17, 30))).toEqual(at(18));
  });
});

describe("buildShiftBoundaries (#768)", () => {
  it("splits a plain evening into whole 2h shifts", () => {
    expect(
      hours(buildShiftBoundaries({ start: at(18), end: at(22) }, 120)),
    ).toEqual([18, 20, 22]);
  });

  it("lets the last shift run 2,5h when the end sits on a half hour", () => {
    expect(
      hours(buildShiftBoundaries({ start: at(18), end: at(22, 30) }, 120)),
    ).toEqual([18, 20, 22.5]);
  });

  it("keeps a last shift of 1h instead of a part shift", () => {
    expect(
      hours(buildShiftBoundaries({ start: at(17), end: at(22) }, 120)),
    ).toEqual([17, 19, 21, 22]);
  });

  it("keeps a last shift of 1h (2)", () => {
    expect(
      hours(buildShiftBoundaries({ start: at(18), end: at(23) }, 120)),
    ).toEqual([18, 20, 22, 23]);
  });

  it("rounds crooked opening times (start to the hour, end to the half hour)", () => {
    expect(
      hours(buildShiftBoundaries({ start: at(17, 45), end: at(22, 10) }, 120)),
    ).toEqual([18, 20, 22]);
  });

  it("yields at least one shift for a degenerate range", () => {
    expect(
      hours(buildShiftBoundaries({ start: at(18), end: at(18) }, 120)),
    ).toEqual([18, 19]);
  });

  it("supports other sizes", () => {
    expect(
      hours(buildShiftBoundaries({ start: at(18), end: at(21) }, 60)),
    ).toEqual([18, 19, 20, 21]);
  });

  it("keeps every last shift between 1h and 2.5h for 2h shifts", () => {
    for (let total = 1; total <= 14; total += 0.5) {
      const b = buildShiftBoundaries(
        { start: at(8), end: at(8 + Math.floor(total), (total % 1) * 60) },
        120,
      );
      const last = (b.at(-1)!.getTime() - b.at(-2)!.getTime()) / 3_600_000;
      expect(last).toBeGreaterThanOrEqual(1);
      expect(last).toBeLessThanOrEqual(2.5);
    }
  });
});

describe("boundaryIndex", () => {
  const boundaries = [18, 20, 22].map((h) => at(h));

  it("supports nearest, floor and ceil", () => {
    expect(boundaryIndex(boundaries, at(18, 40))).toBe(0);
    expect(boundaryIndex(boundaries, at(19, 50))).toBe(1);
    expect(boundaryIndex(boundaries, at(19), "floor")).toBe(0);
    expect(boundaryIndex(boundaries, at(19), "ceil")).toBe(1);
    expect(boundaryIndex(boundaries, at(20), "ceil")).toBe(1);
  });

  it("clamps outside the range", () => {
    expect(boundaryIndex(boundaries, at(10))).toBe(0);
    expect(boundaryIndex(boundaries, at(23))).toBe(2);
  });
});

describe("isWholeShiftRange", () => {
  const boundaries = [18, 20, 22].map((h) => at(h));

  it("accepts one or several whole shifts", () => {
    expect(isWholeShiftRange(boundaries, at(18), at(20))).toBe(true);
    expect(isWholeShiftRange(boundaries, at(18), at(22))).toBe(true);
  });

  it("rejects part shifts", () => {
    expect(isWholeShiftRange(boundaries, at(18), at(19))).toBe(false);
    expect(isWholeShiftRange(boundaries, at(19), at(22))).toBe(false);
  });
});

describe("findFirstFreeShift", () => {
  const boundaries = [16, 18, 20, 22].map((h) => at(h));

  it("returns the first shift fully inside availability", () => {
    expect(
      findFirstFreeShift(boundaries, { start: at(17), end: at(22) }, []),
    ).toEqual({ start: at(18), end: at(20) });
  });

  it("skips booked shifts", () => {
    expect(
      findFirstFreeShift(boundaries, { start: at(16), end: at(22) }, [
        { start: at(16), end: at(18) },
      ]),
    ).toEqual({ start: at(18), end: at(20) });
  });

  it("returns null when nothing fits", () => {
    expect(
      findFirstFreeShift(boundaries, { start: at(17), end: at(19) }, []),
    ).toBeNull();
  });
});

describe("buildDayShiftBoundaries", () => {
  it("ignores list roles (capacity 0) when planned shifts exist", () => {
    const boundaries = buildDayShiftBoundaries(
      { date: at(0) },
      [
        { capacity: 2, targetStartsAt: at(18), targetEndsAt: at(22) },
        { capacity: 0, targetStartsAt: at(12), targetEndsAt: at(23) },
      ],
      120,
    );
    expect(hours(boundaries)).toEqual([18, 20, 22]);
  });
});

describe("isValidShiftSize", () => {
  it("allows only the offered sizes", () => {
    expect(isValidShiftSize(120)).toBe(true);
    expect(isValidShiftSize(45)).toBe(false);
  });
});
