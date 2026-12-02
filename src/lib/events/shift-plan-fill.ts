import { computeDayFill, type DayFill } from "@/lib/events/shift-day-fill";
import { buildDayShiftBoundaries } from "@/lib/events/shift-slots";
import type {
  PlanBooking,
  PlanDay,
  PlanShift,
} from "@/lib/events/shift-plan-types";

/** Besetzungsgrad der Schichten eines Tages (oder einer Rolle) für die
 * Ansichtstypen des Schichtplans (#966): Datumswerte parsen, Schicht-Raster
 * des Tages bilden, in Zeit-Slots zählen. Das Raster stammt immer aus allen
 * Schichten des Tages (`daySlots`), auch wenn nur eine Rolle gezählt wird,
 * damit Tag und Rolle dasselbe Raster sehen. */
export function computeDayFillForPlan(
  day: Pick<PlanDay, "date">,
  shifts: PlanShift[],
  bookings: Pick<PlanBooking, "shiftId" | "startsAt" | "endsAt">[],
  shiftSizeMinutes: number,
  daySlots: PlanShift[] = shifts,
): DayFill | null {
  const toRange = (shift: PlanShift) => ({
    capacity: shift.capacity,
    targetStartsAt: new Date(shift.targetStartsAt),
    targetEndsAt: new Date(shift.targetEndsAt),
  });
  const boundaries = buildDayShiftBoundaries(
    { date: new Date(day.date) },
    daySlots.map(toRange),
    shiftSizeMinutes,
  );
  return computeDayFill(
    shifts.map((shift) => ({
      id: shift.id,
      targetValue: shift.targetValue,
      ...toRange(shift),
    })),
    bookings.map((booking) => ({
      shiftId: booking.shiftId,
      startsAt: new Date(booking.startsAt),
      endsAt: new Date(booking.endsAt),
    })),
    boundaries,
  );
}
