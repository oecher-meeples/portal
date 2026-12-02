"use client";

import {
  HelperListRoles,
  type ListRole,
} from "@/components/feature/admin-events/helper-list-roles";
import {
  HelperPoolBar,
  type PoolMeeple,
} from "@/components/feature/admin-events/helper-pool-bar";
import {
  ShiftDialog,
  type HelperRoleOption,
} from "@/components/feature/admin-events/shift-dialog";
import { ShiftPlanCsvExportButton } from "@/components/feature/admin-events/shift-plan-csv-export-button";
import { ShiftPlanFilterBar } from "@/components/feature/admin-events/shift-plan-filter-bar";
import { ShiftPlanGrid } from "@/components/feature/admin-events/shift-plan-grid";
import { timeInputValue } from "@/components/ui/time-picker";
import type { HelperLoad } from "@/lib/events/helper-overview";
import { buildRoleColumns } from "@/lib/events/shift-plan";
import {
  filterPoolAboveAverage,
  hiddenRoleIds,
  type ShiftPlanFilters,
} from "@/lib/events/shift-plan-filter";
import type {
  PlanBooking,
  PlanDay,
  PlanShift,
} from "@/lib/events/shift-plan-types";

export type ActiveDrag = {
  helperId: string;
  isGuest: boolean;
  displayName: string;
  roleId: string;
  startsAt: string;
  endsAt: string;
} | null;

export type PendingRange = {
  dayId: string;
  startsAt: Date;
  endsAt: Date;
} | null;

export type ShiftPlanDayHandlers = {
  onUnassign: (booking: PlanBooking) => void;
  onResize: Parameters<typeof ShiftPlanGrid>[0]["onResize"];
  onMove: Parameters<typeof ShiftPlanGrid>[0]["onMove"];
  onBookInSlot: (
    shift: PlanShift,
    helperId: string,
    isGuest: boolean,
    slot: { start: Date; end: Date },
  ) => void;
  onAssignListRole: Parameters<typeof HelperListRoles>[0]["onAssign"];
  onAssignAllListRole: Parameters<typeof HelperListRoles>[0]["onAssignAll"];
  onUnassignAll: Parameters<typeof HelperListRoles>[0]["onUnassignAll"];
};

/** Inhalt eines Tages im Schichtplan: Filter, Helferpool, Grid und Listenrollen
 * (aus dem Editor ausgelagert, damit er unter der Dateigrößen-Grenze bleibt). */
export function ShiftPlanDayView({
  eventId,
  day,
  days,
  shifts,
  bookings,
  pool,
  helperRoles,
  helperLoad,
  shiftSizeMinutes,
  activeDrag,
  pendingRange,
  onPendingRangeChange,
  filters,
  onFiltersChange,
  rowHeight,
  onRowHeightChange,
  handlers,
}: {
  eventId: string;
  day: PlanDay;
  days: PlanDay[];
  /** Alle Schichten des Events — gefiltert wird hier auf den Tag. */
  shifts: PlanShift[];
  /** Buchungen dieses Tages. */
  bookings: PlanBooking[];
  /** Pool dieses Tages. */
  pool: PoolMeeple[];
  helperRoles: HelperRoleOption[];
  helperLoad: HelperLoad;
  shiftSizeMinutes: number;
  activeDrag: ActiveDrag;
  pendingRange: PendingRange;
  onPendingRangeChange: (range: PendingRange) => void;
  filters: ShiftPlanFilters;
  onFiltersChange: (filters: ShiftPlanFilters) => void;
  rowHeight: number;
  onRowHeightChange: (rowHeight: number) => void;
  handlers: ShiftPlanDayHandlers;
}) {
  const dayShifts = shifts.filter((shift) => shift.dayId === day.id);
  // Rollen ohne Schichtplanung (capacity 0) stehen nicht im Grid,
  // sondern als Listen darunter.
  const gridShifts = dayShifts.filter((shift) => shift.capacity > 0);
  const listRoles: ListRole[] = [];
  for (const shift of dayShifts) {
    if (
      shift.capacity === 0 &&
      !listRoles.some((role) => role.roleId === shift.roleId)
    ) {
      listRoles.push({
        roleId: shift.roleId,
        roleName: shift.roleName,
        shiftId: shift.id,
      });
    }
  }
  const dayBookings = bookings;
  const dayPlanBookings = dayBookings.filter((b) => !b.isFiller);
  const hidden = hiddenRoleIds(gridShifts, dayPlanBookings, filters);
  const visibleGridShifts = gridShifts.filter(
    (shift) => !hidden.has(shift.roleId),
  );
  const allRolesFull = gridShifts.length > 0 && visibleGridShifts.length === 0;
  const columns = buildRoleColumns(visibleGridShifts);
  const dayPool = filters.hideAboveAverage
    ? filterPoolAboveAverage(pool, helperLoad)
    : pool;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-end gap-2">
        <ShiftPlanCsvExportButton dayId={day.id} />
      </div>
      {pendingRange?.dayId === day.id && (
        <ShiftDialog
          eventId={eventId}
          helperRoles={helperRoles}
          days={days}
          defaultDayId={day.id}
          defaultStartTime={timeInputValue(pendingRange.startsAt.toISOString())}
          defaultEndTime={timeInputValue(pendingRange.endsAt.toISOString())}
          open
          onOpenChange={(open) => {
            if (!open) onPendingRangeChange(null);
          }}
        />
      )}
      <ShiftPlanFilterBar filters={filters} onChange={onFiltersChange} />
      {allRolesFull && (
        <p role="status" className="text-muted-foreground py-4 text-sm">
          Alle Rollen dieses Tages sind voll geplant.
        </p>
      )}
      <HelperPoolBar
        dayId={day.id}
        columns={columns}
        pool={dayPool}
        activeHelperId={activeDrag?.helperId ?? null}
        helperLoad={helperLoad}
      />
      {!allRolesFull && (
        <ShiftPlanGrid
          day={day}
          shifts={gridShifts}
          shiftSizeMinutes={shiftSizeMinutes}
          bookings={dayBookings.filter((b) => !b.isFiller)}
          onUnassign={handlers.onUnassign}
          onResize={handlers.onResize}
          onMove={handlers.onMove}
          onSelectRange={(startsAt, endsAt) =>
            onPendingRangeChange({ dayId: day.id, startsAt, endsAt })
          }
          activeDrag={activeDrag}
          pool={dayPool}
          hiddenRoleIds={hidden}
          poolFilterActive={filters.hideAboveAverage}
          helperLoad={helperLoad}
          rowHeight={rowHeight}
          onRowHeightChange={onRowHeightChange}
          onBookHelper={(shift, slot, entry) =>
            handlers.onBookInSlot(shift, entry.helperId, entry.isGuest, slot)
          }
        />
      )}
      <HelperListRoles
        roles={listRoles}
        pool={pool}
        bookings={dayBookings.filter((b) => b.isFiller)}
        onAssign={handlers.onAssignListRole}
        onUnassign={handlers.onUnassign}
        onAssignAll={handlers.onAssignAllListRole}
        onUnassignAll={handlers.onUnassignAll}
      />
    </div>
  );
}
