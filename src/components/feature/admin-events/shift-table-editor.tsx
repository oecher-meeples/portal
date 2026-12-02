"use client";

import { useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  countBookingsOutsideRange,
  invalidBookingsLabel,
} from "@/lib/events/shift-booking-range";
import { RangeSlider } from "@/components/ui/range-slider";
import { NativeSelect } from "@/components/ui/native-select";
import { useAction, type ActionResult } from "@/components/ui/use-action";
import {
  createShift,
  updateShift,
  deleteShift,
} from "@/components/feature/admin-events/shift-actions";
import type {
  EventDayOption,
  HelperRoleOption,
} from "@/components/feature/admin-events/shift-dialog";
import type { ShiftRow } from "@/components/feature/admin-events/shift-table-section";
import {
  DEFAULT_LIST_ROLE_TARGET,
  adjustCapacityForRole,
  listRoleTargetOf,
} from "@/lib/events/shift-capacity";
import {
  ShiftFilterBar,
  type ShiftFilters,
} from "@/components/feature/admin-events/shift-filter-bar";
import { defaultRangeForDay } from "@/lib/events/shift-defaults";
import { groupRowsByDay } from "@/lib/events/shift-matrix";
import {
  clampMinutesToBounds,
  shiftBoundsFor,
} from "@/lib/events/shift-bounds";
import { formatWeekdayDate } from "@/lib/utils/format";
import {
  MINUTES_PER_DAY,
  combineDateAndMinutes,
  formatMinutesAsTime,
  minutesSinceMidnight,
} from "@/lib/utils/time-of-day";

type EditRow = {
  key: string;
  id: string | null;
  dayId: string;
  roleId: string;
  startMinutes: number;
  endMinutes: number;
  capacity: string;
  /** Beim Laden auf die Öffnungszeit ±1 h gekürzt (#920) — Text der Warnung
   * unter dem Regler, verschwindet bei der nächsten Anpassung. */
  clampNote?: string;
};

/** Stellenzahl bzw. Zielwert (Rolle ohne Schichtplanung, #913; ältere
 * Schichten ohne Zielwert bekommen den Standard). */
function initialRowCapacity(
  shift: ShiftRow,
  helperRoles: HelperRoleOption[],
): string {
  const isList =
    helperRoles.find((role) => role.id === shift.roleId)?.hasShifts === false;
  if (!isList) return String(shift.capacity);
  return String(
    listRoleTargetOf(shift.storedCapacity ?? 0) ?? DEFAULT_LIST_ROLE_TARGET,
  );
}

function rowFromShift(
  shift: ShiftRow,
  days: EventDayOption[],
  helperRoles: HelperRoleOption[],
): EditRow {
  const day = days.find((d) => d.id === shift.dayId);
  const start = minutesSinceMidnight(shift.targetStartsAt);
  // 00:00 als Ende heißt Mitternacht des Folgetags.
  const end = minutesSinceMidnight(shift.targetEndsAt) || MINUTES_PER_DAY;
  const { range, clamped } = day
    ? clampMinutesToBounds([start, end], shiftBoundsFor(day))
    : { range: [start, end] as [number, number], clamped: false };
  return {
    key: shift.id,
    id: shift.id,
    dayId: shift.dayId,
    roleId: shift.roleId,
    startMinutes: range[0],
    endMinutes: range[1],
    capacity: initialRowCapacity(shift, helperRoles),
    ...(clamped && {
      clampNote: `Auf die Öffnungszeit gekürzt: ${formatMinutesAsTime(range[0])} – ${formatMinutesAsTime(range[1])}`,
    }),
  };
}

/** Bearbeitung aller Schichten eines Events auf einmal, nach Tagen gruppiert
 * (#693): alle Tage sichtbar, je Tag ein „+ Schicht“-Button (Regler startet
 * mit den Öffnungszeiten des Tages), je Zeile Rolle/Ziel-Zeitraum
 * (Regler: Öffnungszeit ±1 h, #920)/Stellenzahl. Der Tag einer Schicht ist nicht änderbar. Speichern diffed gegen die ursprüngliche Liste und ruft dieselben
 * Actions wie der Schicht-Dialog auf (create/update/delete). */
export function ShiftTableEditor({
  eventId,
  days,
  shifts,
  helperRoles,
  filters,
  onFiltersChange,
  onCancel,
  onSaved,
}: {
  eventId: string;
  days: EventDayOption[];
  shifts: ShiftRow[];
  helperRoles: HelperRoleOption[];
  /** Filter bleiben beim Wechsel Anzeige ↔ Bearbeiten erhalten (#919). */
  filters: ShiftFilters;
  onFiltersChange: (filters: ShiftFilters) => void;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [rows, setRows] = useState<EditRow[]>(() =>
    shifts.map((shift) => rowFromShift(shift, days, helperRoles)),
  );
  const { run, pending, error } = useAction({ onSuccess: onSaved });
  const nextKey = useRef(0);

  /** #974: nach dem Verkürzen außerhalb liegende Buchungen der Schicht. */
  function invalidLabelOf(row: EditRow): string | null {
    const shift = shifts.find((candidate) => candidate.id === row.id);
    const isList =
      helperRoles.find((role) => role.id === row.roleId)?.hasShifts === false;
    if (!shift || isList) return null;
    return invalidBookingsLabel(
      countBookingsOutsideRange(
        [row.startMinutes, row.endMinutes],
        shift.bookings,
      ),
    );
  }

  function updateRow(key: string, patch: Partial<EditRow>) {
    setRows((current) =>
      current.map((row) =>
        row.key === key ? { ...row, clampNote: undefined, ...patch } : row,
      ),
    );
  }

  function addRow(dayId: string) {
    const day = days.find((d) => d.id === dayId);
    const [startMinutes, endMinutes] = clampMinutesToBounds(
      defaultRangeForDay(day),
      day
        ? shiftBoundsFor(day)
        : { minMinutes: 0, maxMinutes: MINUTES_PER_DAY },
    ).range;
    setRows((current) => [
      ...current,
      {
        key: `new-${nextKey.current++}`,
        id: null,
        dayId,
        roleId:
          filters.roleId !== "alle"
            ? filters.roleId
            : (helperRoles[0]?.id ?? ""),
        startMinutes,
        endMinutes,
        capacity: "1",
      },
    ]);
  }

  function removeRow(key: string) {
    setRows((current) => current.filter((row) => row.key !== key));
  }

  async function handleSave() {
    await run(saveRows);
  }

  /** Löschen, dann anlegen/ändern — bricht beim ersten Fehler ab und gibt ihn
   * zurück, statt ihn (wie früher beim Löschen) zu verschlucken. */
  async function saveRows() {
    const keptIds = new Set(
      rows.map((row) => row.id).filter((id): id is string => id !== null),
    );
    for (const shift of shifts) {
      if (keptIds.has(shift.id)) continue;
      const deleted: ActionResult = await deleteShift(shift.id);
      if (deleted?.error) return deleted;
    }

    for (const row of rows) {
      const day = days.find((d) => d.id === row.dayId);
      if (!day) continue;
      const input = {
        dayId: row.dayId,
        roleId: row.roleId,
        targetStartsAt: combineDateAndMinutes(day.date, row.startMinutes),
        targetEndsAt: combineDateAndMinutes(day.date, row.endMinutes),
        capacity: Number(row.capacity),
      };
      const result = row.id
        ? await updateShift(row.id, input)
        : await createShift(eventId, input);
      if ("error" in result) return result;
    }

    return { success: true as const };
  }

  const actionButtons = (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={pending}
        onClick={onCancel}
      >
        Abbrechen
      </Button>
      <Button type="button" size="sm" disabled={pending} onClick={handleSave}>
        {pending ? "Speichere…" : "Speichern"}
      </Button>
    </>
  );

  // Filter blenden nur aus — die Zeilen bleiben im Bearbeitungsstand und
  // werden beim Speichern weder gelöscht noch verändert (#919).
  const visibleGroups = groupRowsByDay(days, rows)
    .filter(({ day }) => filters.dayId === "alle" || day.id === filters.dayId)
    .map((group) => ({
      ...group,
      rows: group.rows.filter(
        (row) => filters.roleId === "alle" || row.roleId === filters.roleId,
      ),
    }));

  return (
    <div className="flex flex-col gap-3">
      <ShiftFilterBar
        days={days}
        helperRoles={helperRoles}
        filters={filters}
        onChange={onFiltersChange}
        showFillLevel={false}
        actions={actionButtons}
      />
      {visibleGroups.map(({ day, rows: dayRows }) => {
        const bounds = shiftBoundsFor(day);
        return (
          <section
            key={day.id}
            aria-label={formatWeekdayDate(day.date)}
            className="flex flex-col gap-2 rounded-lg border p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">
                {formatWeekdayDate(day.date)}
              </h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => addRow(day.id)}
              >
                <Plus className="size-4" />
                Schicht
              </Button>
            </div>
            {dayRows.length === 0 && (
              <p className="text-muted-foreground text-sm">
                Noch keine Schicht angelegt.
              </p>
            )}
            {dayRows.map((row) => (
              <div
                key={row.key}
                className="grid grid-cols-[10rem_1fr_5rem_auto] items-center gap-3"
              >
                <NativeSelect
                  aria-label="Rolle"
                  size="md"
                  value={row.roleId}
                  onChange={(event) =>
                    updateRow(row.key, {
                      roleId: event.target.value,
                      capacity: adjustCapacityForRole(
                        row.capacity,
                        event.target.value,
                        helperRoles,
                      ),
                    })
                  }
                >
                  {helperRoles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </NativeSelect>
                <div className="min-w-48">
                  <div className="flex flex-wrap items-center justify-between gap-x-2">
                    <span className="text-muted-foreground text-xs">
                      {formatMinutesAsTime(row.startMinutes)} –{" "}
                      {formatMinutesAsTime(row.endMinutes)}
                    </span>
                    {[invalidLabelOf(row), row.clampNote]
                      .filter(Boolean)
                      .map((warning) => (
                        <p
                          key={warning}
                          role="alert"
                          className="border-destructive/40 bg-destructive/10 text-destructive rounded border px-2 py-0.5 text-xs"
                        >
                          {warning}
                        </p>
                      ))}
                  </div>
                  <RangeSlider
                    min={bounds.minMinutes}
                    max={bounds.maxMinutes}
                    step={15}
                    value={[row.startMinutes, row.endMinutes]}
                    onValueChange={([startMinutes, endMinutes]) =>
                      updateRow(row.key, { startMinutes, endMinutes })
                    }
                    getAriaLabel={(index) =>
                      index === 0 ? "Ziel-Beginn" : "Ziel-Ende"
                    }
                  />
                </div>
                <Input
                  aria-label={
                    helperRoles.find((role) => role.id === row.roleId)
                      ?.hasShifts === false
                      ? "Zielwert"
                      : "Stellenzahl"
                  }
                  type="number"
                  min={0}
                  value={row.capacity}
                  onChange={(event) =>
                    updateRow(row.key, { capacity: event.target.value })
                  }
                />
                <Button
                  type="button"
                  variant="destructive"
                  size="icon-sm"
                  aria-label="Zeile entfernen"
                  onClick={() => removeRow(row.key)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </section>
        );
      })}

      {error && <p className="text-destructive text-sm">{error}</p>}

      <div className="flex justify-end gap-2">{actionButtons}</div>
    </div>
  );
}
