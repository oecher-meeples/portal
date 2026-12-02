import type { HelperLoad } from "@/lib/events/helper-overview";
import { buildRoleColumns } from "@/lib/events/shift-plan";
import { isRoleFullyCovered } from "@/lib/events/shift-role-coverage";
import type { PlanBooking, PlanShift } from "@/lib/events/shift-plan-types";

export type ShiftPlanFilters = {
  /** Rollen-Spalten ausblenden, die an diesem Tag lückenlos abgedeckt sind. */
  hideFullRoles: boolean;
  /** Pool-Einträge von Personen über der Ø-Auslastung ausblenden. */
  hideAboveAverage: boolean;
};

export const NO_PLAN_FILTERS: ShiftPlanFilters = {
  hideFullRoles: false,
  hideAboveAverage: false,
};

/** Rollen-IDs, die am Tag voll geplant sind (`isRoleFullyCovered`, grüner
 * Spaltenkopf) — nur Rollen mit Schichtplanung (`gridShifts`). */
export function fullyCoveredRoleIds(
  gridShifts: PlanShift[],
  bookings: PlanBooking[],
): Set<string> {
  return new Set(
    buildRoleColumns(gridShifts)
      .filter((group) => isRoleFullyCovered(group, gridShifts, bookings))
      .map((group) => group.roleId),
  );
}

/** Zu verbergende Rollen-Spalten (#914). Die Kollisionsprüfung arbeitet
 * weiter mit allen Schichten und Buchungen — verborgen wird nur die Anzeige. */
export function hiddenRoleIds(
  gridShifts: PlanShift[],
  bookings: PlanBooking[],
  filters: ShiftPlanFilters,
): Set<string> {
  return filters.hideFullRoles
    ? fullyCoveredRoleIds(gridShifts, bookings)
    : new Set();
}

/** Pool ohne Personen, deren gebuchte Minuten über alle Tage strikt über dem
 * Durchschnitt je Helfer liegen (#914); wer genau beim Ø liegt, bleibt. */
export function filterPoolAboveAverage<T extends { helperId: string }>(
  pool: T[],
  load: Pick<HelperLoad, "minutesByHelper" | "averageMinutes">,
): T[] {
  return pool.filter(
    (entry) =>
      (load.minutesByHelper[entry.helperId] ?? 0) <= load.averageMinutes,
  );
}
