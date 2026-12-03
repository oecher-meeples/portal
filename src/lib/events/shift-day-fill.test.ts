import { describe, expect, it } from "vitest";
import { computeDayFill } from "./shift-day-fill";
import { computeShiftSlotFill } from "./shift-slot-fill";

const at = (hour: number) => new Date(Date.UTC(2026, 11, 5, hour));
// Schicht-Raster 10–12, 12–14, 14–16.
const boundaries = [at(10), at(12), at(14), at(16)];
const shift = (id: string, capacity: number, from = 10, to = 16) => ({
  id,
  capacity,
  targetStartsAt: at(from),
  targetEndsAt: at(to),
});
const booking = (shiftId: string, from: number, to: number) => ({
  shiftId,
  startsAt: at(from),
  endsAt: at(to),
});

describe("computeShiftSlotFill (#966)", () => {
  it("needs slots × capacity and counts covered slots", () => {
    const fill = computeShiftSlotFill(
      shift("a", 2),
      [booking("a", 10, 16), booking("a", 10, 14)],
      boundaries,
    );

    expect(fill).toEqual({ booked: 5, needed: 6 });
  });

  it("caps an overbooked slot at the capacity", () => {
    const fill = computeShiftSlotFill(
      shift("a", 1, 10, 12),
      [booking("a", 10, 12), booking("a", 10, 12)],
      boundaries,
    );

    expect(fill).toEqual({ booked: 1, needed: 1 });
  });

  it("does not count a partially covered slot", () => {
    const fill = computeShiftSlotFill(
      shift("a", 1, 10, 14),
      [booking("a", 10, 13)],
      boundaries,
    );

    expect(fill).toEqual({ booked: 1, needed: 2 });
  });

  it("treats a target window without a raster slot as one slot", () => {
    const fill = computeShiftSlotFill(
      { capacity: 2, targetStartsAt: at(11), targetEndsAt: at(11) },
      [],
      boundaries,
    );

    expect(fill.needed).toBe(2);
  });
});

describe("computeDayFill (#922, #966)", () => {
  it("is below 100 % while slots are open, even with a full head count", () => {
    const fill = computeDayFill(
      [shift("a", 1)],
      [booking("a", 10, 12), booking("a", 10, 12), booking("a", 10, 12)],
      boundaries,
    );

    expect(fill).toEqual({ booked: 1, places: 3, percent: 33 });
  });

  it("reaches 100 % only when every slot is staffed", () => {
    const fill = computeDayFill(
      [shift("a", 1)],
      [booking("a", 10, 12), booking("a", 12, 16)],
      boundaries,
    );

    expect(fill).toEqual({ booked: 3, places: 3, percent: 100 });
  });

  it("counts list roles with their target value", () => {
    const fill = computeDayFill(
      [shift("a", 1, 10, 12), { ...shift("list", 0), targetValue: 15 }],
      [
        booking("a", 10, 12),
        ...Array.from({ length: 5 }, () => booking("list", 10, 16)),
      ],
      boundaries,
    );

    expect(fill).toEqual({ booked: 6, places: 16, percent: 37 });
  });

  it("is null without planned places", () => {
    expect(computeDayFill([], [], boundaries)).toBeNull();
    expect(
      computeDayFill([{ ...shift("list", 0), targetValue: 0 }], [], boundaries),
    ).toBeNull();
  });
});
