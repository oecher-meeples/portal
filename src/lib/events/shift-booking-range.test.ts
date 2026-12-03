import { describe, expect, it } from "vitest";
import {
  countBookingsOutsideRange,
  invalidBookingsLabel,
} from "./shift-booking-range";

// Berliner Wanduhr im Dezember = UTC+1.
const berlin = (hour: number) => new Date(Date.UTC(2026, 11, 5, hour - 1));
const booking = (from: number, to: number) => ({
  startsAt: berlin(from),
  endsAt: berlin(to),
});
const minutes = (hour: number) => hour * 60;

describe("countBookingsOutsideRange (#974)", () => {
  it("counts nothing when every booking lies inside", () => {
    expect(
      countBookingsOutsideRange(
        [minutes(10), minutes(22)],
        [booking(10, 12), booking(18, 22)],
      ),
    ).toBe(0);
  });

  it("counts partly and fully outside bookings", () => {
    expect(
      countBookingsOutsideRange(
        [minutes(10), minutes(20)],
        [booking(10, 12), booking(18, 22), booking(21, 23)],
      ),
    ).toBe(2);
  });

  it("treats a booking ending at midnight as ending at 24:00", () => {
    expect(
      countBookingsOutsideRange([minutes(18), minutes(24)], [booking(22, 24)]),
    ).toBe(0);
    expect(
      countBookingsOutsideRange([minutes(18), minutes(23)], [booking(22, 24)]),
    ).toBe(1);
  });
});

describe("invalidBookingsLabel (#974)", () => {
  it("names the number or returns null", () => {
    expect(invalidBookingsLabel(0)).toBeNull();
    expect(invalidBookingsLabel(1)).toBe("1 ungültige Schichtbuchung");
    expect(invalidBookingsLabel(3)).toBe("3 ungültige Schichtbuchungen");
  });
});
