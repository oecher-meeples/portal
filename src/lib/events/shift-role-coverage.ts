import { computeShiftFillStatus } from "@/lib/events/shift-capacity";
import type { RoleColumnGroup } from "@/lib/events/shift-plan";
import type { PlanBooking, PlanShift } from "@/lib/events/shift-plan-types";

/** "Voll geplant" (#162, #677): every Shift row for this role on this day
 * must be full per the shared fill status (count reached and gap-free) — a
 * role with several target windows only counts once all of them are staffed. */
export function isRoleFullyCovered(
  group: RoleColumnGroup,
  shifts: PlanShift[],
  bookings: PlanBooking[],
): boolean {
  const roleShifts = shifts.filter((shift) => shift.roleId === group.roleId);
  if (roleShifts.length === 0) return false;
  return roleShifts.every(
    (shift) =>
      computeShiftFillStatus(
        {
          capacity: shift.capacity,
          targetStartsAt: new Date(shift.targetStartsAt),
          targetEndsAt: new Date(shift.targetEndsAt),
        },
        bookings
          .filter((booking) => booking.shiftId === shift.id)
          .map((booking) => ({
            startsAt: new Date(booking.startsAt),
            endsAt: new Date(booking.endsAt),
          })),
      ).isFull,
  );
}
