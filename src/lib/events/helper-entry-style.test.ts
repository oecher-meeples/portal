import { describe, expect, it } from "vitest";
import {
  availabilityRatio,
  fillPercentOf,
  helperEntryStyle,
} from "./helper-entry-style";
import {
  buildHelperLoad,
  ratioColor,
  utilizationColor,
  type HelperOverviewGroup,
} from "./helper-overview";

function group(
  helperId: string,
  offeredMinutes: number,
  bookedMinutes: number,
): HelperOverviewGroup {
  return {
    helperId,
    isGuest: false,
    displayName: helperId,
    profilePictureUrl: null,
    profilePictureVisibility: "INTERN",
    rows: [
      {
        dayDate: "2026-12-04T00:00:00.000Z",
        startsAt: "",
        endsAt: "",
        roleNames: [],
        utilizationPercent: 0,
        bookedMinutes,
        offeredMinutes,
      },
    ],
  };
}

// A: 8 h / 0 h, B: 4 h / 2 h, C: 2 h / 2 h (Beispiel aus #916)
const load = buildHelperLoad([
  group("a", 480, 0),
  group("b", 240, 120),
  group("c", 120, 120),
]);
const DAY = "2026-12-04T00:00:00.000Z";

describe("availabilityRatio (#916)", () => {
  it("is 1 at the most and 0 at the least available time of the day", () => {
    expect(availabilityRatio(480, { min: 120, max: 480 })).toBe(1);
    expect(availabilityRatio(120, { min: 120, max: 480 })).toBe(0);
    expect(availabilityRatio(300, { min: 120, max: 480 })).toBe(0.5);
  });

  it("is green (1) when min equals max or only one person", () => {
    expect(availabilityRatio(240, { min: 240, max: 240 })).toBe(1);
  });
});

describe("fillPercentOf", () => {
  it("is booked share of offered time, limited to 0–100", () => {
    expect(fillPercentOf(120, 240)).toBe(50);
    expect(fillPercentOf(300, 240)).toBe(100);
    expect(fillPercentOf(10, 0)).toBe(0);
  });
});

describe("helperEntryStyle", () => {
  it("derives border colour, fill and label per helper and day", () => {
    const a = helperEntryStyle(load, "a", DAY)!;
    const b = helperEntryStyle(load, "b", DAY)!;
    const c = helperEntryStyle(load, "c", DAY)!;

    expect([a.fillPercent, b.fillPercent, c.fillPercent]).toEqual([0, 50, 100]);
    expect(a.borderColor).toBe(ratioColor(1));
    expect(c.borderColor).toBe(ratioColor(0));
    expect(b.background).toContain("50%");
    expect(b.label).toContain("Verfügbar 4h");
    expect(b.label).toContain("verplant 2h (50 %)");
    expect(b.label).toContain("Ø");
  });

  it("is null without availability on that day", () => {
    expect(helperEntryStyle(load, "x", DAY)).toBeNull();
    expect(helperEntryStyle(load, "a", "2026-12-05T00:00:00.000Z")).toBeNull();
  });
});

describe("one gradient for dot and base colour", () => {
  it("utilizationColor uses ratioColor", () => {
    expect(utilizationColor(60, 120)).toBe(ratioColor(0.5));
    expect(utilizationColor(500, 120)).toBe(ratioColor(1));
    expect(utilizationColor(0, 0)).toBe(ratioColor(1));
  });
});

describe("loadLabel (#973)", () => {
  const withListRole = (hasListRole: boolean) =>
    buildHelperLoad([
      {
        ...group("b", 240, 120),
        rows: [{ ...group("b", 240, 120).rows[0], hasListRole }],
      },
    ]);

  it("shows planned/available hours in grey short form", () => {
    expect(helperEntryStyle(withListRole(false), "b", DAY)?.loadLabel).toBe(
      "2h/4h",
    );
  });

  it("adds a plus after the planned time for a list-role assignment", () => {
    expect(helperEntryStyle(withListRole(true), "b", DAY)?.loadLabel).toBe(
      "2h+/4h",
    );
  });
});
