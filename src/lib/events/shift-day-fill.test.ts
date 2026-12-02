import { describe, expect, it } from "vitest";
import { computeDayFill } from "./shift-day-fill";

const book = (shiftId: string, n: number) =>
  Array.from({ length: n }, () => ({ shiftId }));

describe("computeDayFill (#922)", () => {
  it("counts bookings over planned places across roles", () => {
    const fill = computeDayFill(
      [
        { id: "a", capacity: 3 },
        { id: "b", capacity: 2 },
      ],
      [...book("a", 3), ...book("b", 1)],
    );

    expect(fill).toEqual({ booked: 4, places: 5, percent: 80 });
  });

  it("caps overbooked shifts at their capacity", () => {
    const fill = computeDayFill([{ id: "a", capacity: 2 }], book("a", 3));

    expect(fill).toEqual({ booked: 2, places: 2, percent: 100 });
  });

  it("rounds down so 100 % only appears when fully booked", () => {
    const fill = computeDayFill([{ id: "a", capacity: 3 }], book("a", 2));

    expect(fill?.percent).toBe(66);
  });

  it("counts list roles with their target value", () => {
    const fill = computeDayFill(
      [
        { id: "a", capacity: 2 },
        { id: "list", capacity: 0, targetValue: 15 },
      ],
      [...book("a", 2), ...book("list", 5)],
    );

    expect(fill).toEqual({ booked: 7, places: 17, percent: 41 });
  });

  it("is null for a day without planned places", () => {
    expect(computeDayFill([], [])).toBeNull();
    expect(computeDayFill([{ id: "l", capacity: 0 }], book("l", 2))).toBeNull();
  });
});
