import { DayFillPill } from "@/components/entities/day-fill-pill";
import { isRoleFullyCovered } from "@/lib/events/shift-role-coverage";
import { computeDayFillForPlan } from "@/lib/events/shift-plan-fill";
import type { RoleColumnGroup } from "@/lib/events/shift-plan";
import type {
  PlanBooking,
  PlanDay,
  PlanShift,
} from "@/lib/events/shift-plan-types";

/** Kopfzeile des Schichtplan-Grids (#157): je Rolle der Name mit der Belegung
 * in Prozent (#967, selbe Pille wie die Tag-Auswahl); grün hinterlegt, wenn
 * die Rolle lückenlos abgedeckt ist. Ausgelagert aus `shift-plan-grid.tsx`
 * (400-Zeilen-Grenze). */
export function ShiftPlanRoleHeaders({
  day,
  columns,
  shifts,
  bookings,
  shiftSizeMinutes,
  scale = 1,
}: {
  day: PlanDay;
  columns: RoleColumnGroup[];
  shifts: PlanShift[];
  bookings: PlanBooking[];
  shiftSizeMinutes: number;
  /** Zoomfaktor des Rasters (#1053). */
  scale?: number;
}) {
  return (
    <>
      {columns.map((group) => {
        const fullyCovered = isRoleFullyCovered(group, shifts, bookings);
        return (
          <div
            key={group.roleId}
            title={
              fullyCovered ? "Voll geplant — lückenlos abgedeckt" : undefined
            }
            className={`sticky top-0 z-20 min-w-0 border-b border-l px-2 py-1.5 text-center text-xs font-semibold break-words ${
              fullyCovered
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                : "bg-muted/50"
            }`}
            style={{
              gridColumn: `span ${group.capacity}`,
              gridRow: 1,
              fontSize: scale === 1 ? undefined : Math.max(8, 12 * scale),
            }}
          >
            <span className="inline-flex items-center justify-center gap-1.5">
              {group.roleName}
              <DayFillPill
                fill={computeDayFillForPlan(
                  day,
                  shifts.filter((shift) => shift.roleId === group.roleId),
                  bookings,
                  shiftSizeMinutes,
                  shifts,
                )}
              />
            </span>
          </div>
        );
      })}
    </>
  );
}
