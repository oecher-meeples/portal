"use client";

import type { ReactNode } from "react";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import type {
  EventDayOption,
  HelperRoleOption,
} from "@/components/feature/admin-events/shift-dialog";
import { formatWeekdayDate } from "@/lib/utils/format";

export type FillLevelFilter = "alle" | "unvollstaendig";

export type ShiftFilters = {
  dayId: string;
  roleId: string;
  fillLevel: FillLevelFilter;
};

export const NO_SHIFT_FILTERS: ShiftFilters = {
  dayId: "alle",
  roleId: "alle",
  fillLevel: "alle",
};

/** Filterleiste der Schichten-Tabelle und der Schnellbearbeitung (#919): Tag,
 * Rolle und — nur in der Anzeige — Füllstand. Jeder aktive Filter hat ein „×“.
 * `actions` steht rechts (Anzeige: Anfragen/Matrix/Bearbeiten; Bearbeiten:
 * Abbrechen/Speichern). */
export function ShiftFilterBar({
  days,
  helperRoles,
  filters,
  onChange,
  showFillLevel,
  actions,
}: {
  days: EventDayOption[];
  helperRoles: HelperRoleOption[];
  filters: ShiftFilters;
  onChange: (filters: ShiftFilters) => void;
  showFillLevel: boolean;
  actions: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Tag" htmlFor="shift-filter-day">
          <NativeSelect
            id="shift-filter-day"
            size="md"
            value={filters.dayId}
            onChange={(event) =>
              onChange({ ...filters, dayId: event.target.value })
            }
            onClear={
              filters.dayId !== "alle"
                ? () => onChange({ ...filters, dayId: "alle" })
                : undefined
            }
            clearLabel="Tag-Filter zurücksetzen"
          >
            <option value="alle">Alle</option>
            {days.map((day) => (
              <option key={day.id} value={day.id}>
                {formatWeekdayDate(day.date)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Rolle" htmlFor="shift-filter-role">
          <NativeSelect
            id="shift-filter-role"
            size="md"
            value={filters.roleId}
            onChange={(event) =>
              onChange({ ...filters, roleId: event.target.value })
            }
            onClear={
              filters.roleId !== "alle"
                ? () => onChange({ ...filters, roleId: "alle" })
                : undefined
            }
            clearLabel="Rollen-Filter zurücksetzen"
          >
            <option value="alle">Alle</option>
            {helperRoles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        {showFillLevel && (
          <Field label="Füllstand" htmlFor="shift-filter-fill-level">
            <NativeSelect
              id="shift-filter-fill-level"
              size="md"
              value={filters.fillLevel}
              onChange={(event) =>
                onChange({
                  ...filters,
                  fillLevel: event.target.value as FillLevelFilter,
                })
              }
              onClear={
                filters.fillLevel !== "alle"
                  ? () => onChange({ ...filters, fillLevel: "alle" })
                  : undefined
              }
              clearLabel="Füllstand-Filter zurücksetzen"
            >
              <option value="alle">Alle</option>
              <option value="unvollstaendig">Unvollständige</option>
            </NativeSelect>
          </Field>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </div>
  );
}
