import { describe, expect, it } from "vitest";
import {
  NO_PLAN_FILTERS,
  filterPoolAboveAverage,
  hiddenRoleIds,
} from "./shift-plan-filter";
import type { PlanBooking, PlanShift } from "./shift-plan-types";

const shift = (id: string, roleId: string): PlanShift => ({
  id,
  dayId: "d1",
  roleId,
  roleName: roleId,
  capacity: 1,
  targetStartsAt: "2026-12-04T10:00:00.000Z",
  targetEndsAt: "2026-12-04T12:00:00.000Z",
});
const booking = (shiftId: string, roleId: string): PlanBooking =>
  ({
    id: `b-${shiftId}`,
    shiftId,
    roleId,
    dayId: "d1",
    helperId: "h",
    isGuest: false,
    isFiller: false,
    displayName: "H",
    startsAt: "2026-12-04T10:00:00.000Z",
    endsAt: "2026-12-04T12:00:00.000Z",
  }) as PlanBooking;

describe("hiddenRoleIds (#914)", () => {
  const shifts = [shift("s1", "A"), shift("s2", "B")];
  const bookings = [booking("s1", "A")];

  it("hides only fully covered roles when the filter is on", () => {
    expect(
      hiddenRoleIds(shifts, bookings, {
        ...NO_PLAN_FILTERS,
        hideFullRoles: true,
      }),
    ).toEqual(new Set(["A"]));
  });

  it("hides nothing with the filter off", () => {
    expect(hiddenRoleIds(shifts, bookings, NO_PLAN_FILTERS).size).toBe(0);
  });

  it("shows a role again once it is no longer covered", () => {
    expect(
      hiddenRoleIds(shifts, [], { ...NO_PLAN_FILTERS, hideFullRoles: true })
        .size,
    ).toBe(0);
  });
});

describe("filterPoolAboveAverage (#914)", () => {
  const load = {
    minutesByHelper: { x: 300, y: 240, z: 120 },
    averageMinutes: 240,
  };

  it("hides strictly above average, keeps equal and below", () => {
    const pool = [{ helperId: "x" }, { helperId: "y" }, { helperId: "z" }];

    expect(filterPoolAboveAverage(pool, load).map((e) => e.helperId)).toEqual([
      "y",
      "z",
    ]);
  });

  it("keeps people without any booking", () => {
    expect(filterPoolAboveAverage([{ helperId: "new" }], load)).toHaveLength(1);
  });
});
