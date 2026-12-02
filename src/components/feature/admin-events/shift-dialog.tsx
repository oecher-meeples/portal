"use client";

import { useState } from "react";
import { Plus, Pencil } from "lucide-react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { Field, TextField } from "@/components/ui/field";
import { TimePicker, timeInputValue } from "@/components/ui/time-picker";
import { NativeSelect } from "@/components/ui/native-select";
import {
  createShift,
  updateShift,
} from "@/components/feature/admin-events/shift-actions";
import {
  DEFAULT_LIST_ROLE_TARGET,
  adjustCapacityForRole,
  listRoleTargetOf,
} from "@/lib/events/shift-capacity";
import { shiftBoundsFor } from "@/lib/events/shift-bounds";
import { formatTimePlain, formatWeekdayDate } from "@/lib/utils/format";
import {
  countBookingsOutsideRange,
  invalidBookingsLabel,
} from "@/lib/events/shift-booking-range";
import {
  MINUTES_PER_DAY,
  combineDateAndMinutes,
  formatMinutesAsTime,
  timeStringToMinutes,
} from "@/lib/utils/time-of-day";

export type EditableShift = {
  id: string;
  dayId: string;
  roleId: string;
  roleName: string;
  targetStartsAt: string;
  targetEndsAt: string;
  capacity: number;
  /** Gespeicherte `capacity` — bei Rollen ohne Schichtplanung der Zielwert (#913). */
  storedCapacity?: number;
  /** Zugewiesene Blöcke — Grundlage der Warnung bei verkürztem Zeitraum (#974). */
  bookings?: { startsAt: Date | string; endsAt: Date | string }[];
};

/** `hasShifts = false`: Rolle ohne Schichtplanung — keine Stellenzahl (#827). */
export type HelperRoleOption = {
  id: string;
  name: string;
  hasShifts: boolean;
};
export type EventDayOption = {
  id: string;
  date: string;
  startsAt?: string | null;
  endsAt?: string | null;
};

/** Kombiniert das Kalenderdatum des gewählten Tags mit einer "HH:mm"-Uhrzeit
 * (Berliner Wanduhr, #930) zum Date, das die Action erwartet — Ziel-Beginn/-Ende
 * sind reine Uhrzeiten, das Datum kommt aus der Tag-Auswahl. */
/** Stellenzahl bzw. (Rollen ohne Schichtplanung) Zielwert zum Vorbelegen. */
function initialCapacity(
  shift: EditableShift | undefined,
  helperRoles: HelperRoleOption[],
): string {
  const role = helperRoles.find(
    (r) => r.id === (shift?.roleId ?? helperRoles[0]?.id),
  );
  if (role?.hasShifts === false) {
    return String(
      listRoleTargetOf(shift?.storedCapacity ?? 0) ?? DEFAULT_LIST_ROLE_TARGET,
    );
  }
  return String(shift?.capacity ?? 1);
}

function toDateTime(dateIso: string, time: string): Date {
  return combineDateAndMinutes(dateIso, timeStringToMinutes(time));
}

export function ShiftDialog({
  eventId,
  shift,
  helperRoles,
  days,
  defaultDayId,
  defaultStartTime,
  defaultEndTime,
  open,
  onOpenChange,
}: {
  eventId: string;
  shift?: EditableShift;
  helperRoles: HelperRoleOption[];
  days: EventDayOption[];
  /** Tag, mit dem sich anlegen befüllt — z. B. der Tab, aus dem heraus der
   * Dialog im Schichtplan-Editor geöffnet wurde. Ohne Wirkung beim Bearbeiten
   * einer bestehenden Schicht (die behält ihren eigenen Tag). */
  defaultDayId?: string;
  /** Vorausgefüllte Ziel-Zeiten aus einer Zellen-Auswahl im Schichtplan-Grid
   * (Schnellanlage) — nur beim Anlegen wirksam, HH:mm. */
  defaultStartTime?: string;
  defaultEndTime?: string;
  /** Gesteuerter Open-State statt eigenem Trigger — für die programmatische
   * Öffnung nach einer Zellen-Auswahl. Ohne diese Props zeigt der Dialog wie
   * gewohnt seinen eigenen Trigger-Button (Anlegen/Bearbeiten). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const isEdit = Boolean(shift);
  const isControlled = open !== undefined;
  const initialDayId = () => shift?.dayId ?? defaultDayId ?? days[0]?.id ?? "";
  const [dayId, setDayId] = useState(initialDayId);
  const [roleId, setRoleId] = useState(
    shift?.roleId ?? helperRoles[0]?.id ?? "",
  );
  const [targetStartsAt, setTargetStartsAt] = useState(
    shift ? timeInputValue(shift.targetStartsAt) : (defaultStartTime ?? ""),
  );
  const [targetEndsAt, setTargetEndsAt] = useState(
    shift ? timeInputValue(shift.targetEndsAt) : (defaultEndTime ?? ""),
  );
  const [capacity, setCapacity] = useState(() =>
    initialCapacity(shift, helperRoles),
  );
  const isListRole =
    helperRoles.find((role) => role.id === roleId)?.hasShifts === false;
  const selectedDay = days.find((day) => day.id === dayId);
  const bounds = shiftBoundsFor(selectedDay ?? { date: new Date(0) });

  const invalidLabel =
    isEdit && !isListRole
      ? invalidBookingsLabel(
          countBookingsOutsideRange(
            [
              timeStringToMinutes(targetStartsAt),
              timeStringToMinutes(targetEndsAt) || MINUTES_PER_DAY,
            ],
            shift?.bookings ?? [],
          ),
        )
      : null;

  function reset() {
    setDayId(initialDayId());
    setRoleId(shift?.roleId ?? helperRoles[0]?.id ?? "");
    setTargetStartsAt(
      shift ? timeInputValue(shift.targetStartsAt) : (defaultStartTime ?? ""),
    );
    setTargetEndsAt(
      shift ? timeInputValue(shift.targetEndsAt) : (defaultEndTime ?? ""),
    );
    setCapacity(initialCapacity(shift, helperRoles));
  }

  return (
    <ActionDialog
      trigger={
        isControlled ? undefined : isEdit ? (
          <Button variant="outline" size="sm" className="gap-1.5">
            <Pencil className="size-4" />
            Bearbeiten
          </Button>
        ) : (
          <Button size="sm" className="gap-1.5">
            <Plus className="size-4" />
            Schicht anlegen
          </Button>
        )
      }
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "Schicht bearbeiten" : "Neue Schicht"}
      description="Bedarf an einer Helferrolle für einen Event-Tag — Stellenzahl plus eigener Ziel-Zeitraum, unabhängig vom Event-Zeitraum."
      submitLabel={isEdit ? "Speichern" : "Schicht anlegen"}
      canSubmit={
        Boolean(dayId) &&
        Boolean(roleId) &&
        Boolean(targetStartsAt) &&
        Boolean(targetEndsAt)
      }
      action={() => {
        const dayDate = days.find((day) => day.id === dayId)?.date ?? "";
        const input = {
          dayId,
          roleId,
          targetStartsAt: toDateTime(dayDate, targetStartsAt),
          targetEndsAt: toDateTime(dayDate, targetEndsAt),
          capacity: Number(capacity),
        };
        return shift
          ? updateShift(shift.id, input)
          : createShift(eventId, input);
      }}
      onReset={reset}
    >
      <Field label="Tag" htmlFor="shift-day">
        <NativeSelect
          id="shift-day"
          size="md"
          value={dayId}
          onChange={(event) => setDayId(event.target.value)}
        >
          {days.map((day) => (
            <option key={day.id} value={day.id}>
              {formatWeekdayDate(day.date)}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <p className="text-muted-foreground -mt-2 text-xs">
        {selectedDay?.startsAt && selectedDay.endsAt
          ? `Öffnungszeiten: ${formatTimePlain(selectedDay.startsAt)} – ${formatTimePlain(selectedDay.endsAt)}`
          : "Für diesen Tag sind noch keine Öffnungszeiten hinterlegt."}
      </p>
      <Field label="Rolle" htmlFor="shift-role">
        <NativeSelect
          id="shift-role"
          size="md"
          value={roleId}
          onChange={(event) => {
            setRoleId(event.target.value);
            setCapacity((current) =>
              adjustCapacityForRole(current, event.target.value, helperRoles),
            );
          }}
        >
          {helperRoles.map((role) => (
            <option key={role.id} value={role.id}>
              {role.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <p className="text-muted-foreground -mt-2 text-xs">
        Schichten liegen innerhalb der Öffnungszeit ±1 h
        {selectedDay
          ? ` (${formatMinutesAsTime(bounds.minMinutes)} – ${formatMinutesAsTime(bounds.maxMinutes)})`
          : ""}
        .
      </p>
      {invalidLabel && (
        <p role="alert" className="text-destructive text-xs">
          {invalidLabel}
        </p>
      )}
      <TimePicker
        id="shift-target-starts"
        label="Ziel-Beginn"
        value={targetStartsAt}
        onChange={setTargetStartsAt}
        minTime={formatMinutesAsTime(bounds.minMinutes)}
        maxTime={formatMinutesAsTime(bounds.maxMinutes)}
        required
      />
      <TimePicker
        id="shift-target-ends"
        label="Ziel-Ende"
        value={targetEndsAt}
        onChange={setTargetEndsAt}
        minTime={formatMinutesAsTime(bounds.minMinutes)}
        maxTime={formatMinutesAsTime(bounds.maxMinutes)}
        required
      />
      <TextField
        id="shift-capacity"
        label={isListRole ? "Zielwert" : "Stellenzahl"}
        type="number"
        min={isListRole ? 1 : 0}
        hint={
          isListRole
            ? "Rein visuell: ab diesem Wert wird die Zeile in der Schichtenübersicht grün. Begrenzt keine Buchungen."
            : undefined
        }
        value={capacity}
        onChange={(event) => setCapacity(event.target.value)}
        required
      />
    </ActionDialog>
  );
}
