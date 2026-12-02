import { describe, expect, it } from "vitest";
import { DEFAULT_SHIFT_RANGE, defaultRangeForDay } from "./shift-defaults";

describe("defaultRangeForDay", () => {
  it("falls back to 09:00–18:00 without opening hours", () => {
    expect(defaultRangeForDay(undefined)).toEqual(DEFAULT_SHIFT_RANGE);
    expect(defaultRangeForDay({ startsAt: null, endsAt: null })).toEqual([
      540, 1080,
    ]);
  });

  it("uses the day's opening hours when set", () => {
    const startsAt = "2026-10-10T10:00:00.000Z"; // 12:00 MESZ
    const endsAt = "2026-10-10T20:00:00.000Z"; // 22:00 MESZ
    expect(defaultRangeForDay({ startsAt, endsAt })).toEqual([720, 1320]);
  });
});
