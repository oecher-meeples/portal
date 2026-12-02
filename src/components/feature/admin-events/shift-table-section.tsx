"use client";

import { useState } from "react";
import { Pencil, Send, Trash2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { HelperPhase } from "@prisma/client";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { Explained } from "@/components/ui/explained";
import { buildDayShiftBoundaries } from "@/lib/events/shift-slots";
import { computeShiftSlotFill } from "@/lib/events/shift-slot-fill";
import { shiftRequestButtonText } from "@/lib/events/helper-phase";
import { ActionButton } from "@/components/ui/action-button";
import {
  ShiftDialog,
  type EditableShift,
  type EventDayOption,
  type HelperRoleOption,
} from "@/components/feature/admin-events/shift-dialog";
import { ShiftMatrixDialog } from "@/components/feature/admin-events/shift-matrix-dialog";
import {
  NO_SHIFT_FILTERS,
  ShiftFilterBar,
  type ShiftFilters,
} from "@/components/feature/admin-events/shift-filter-bar";
import { ShiftTableEditor } from "@/components/feature/admin-events/shift-table-editor";
import { deleteShift } from "@/components/feature/admin-events/shift-actions";
import { setEventHelperPhase } from "@/components/feature/admin-events/actions";
import {
  isListRoleTargetReached,
  listRoleTargetOf,
} from "@/lib/events/shift-capacity";
import { formatTimeRange, formatWeekdayDate } from "@/lib/utils/format";

export type ShiftRow = EditableShift & {
  dayDate: string;
  bookings: { confirmedAt: Date | null; startsAt: Date; endsAt: Date }[];
};

/** Füllstand in Zeit-Slots (#966); Rollen ohne Schichtplanung zählen die
 * Buchungen (Anzahl gegen Zielwert). */
function fillOf(shift: ShiftRow, boundariesByDay: Map<string, Date[]>) {
  if (shift.capacity === 0) {
    return { booked: shift.bookings.length, needed: 0, isFull: false };
  }
  const fill = computeShiftSlotFill(
    {
      capacity: shift.capacity,
      targetStartsAt: new Date(shift.targetStartsAt),
      targetEndsAt: new Date(shift.targetEndsAt),
    },
    shift.bookings,
    boundariesByDay.get(shift.dayId) ?? [],
  );
  return { ...fill, isFull: fill.booked >= fill.needed };
}

function boundariesByDayOf(shifts: ShiftRow[], sizeMinutes: number) {
  const byDay = new Map<string, ShiftRow[]>();
  for (const shift of shifts) {
    byDay.set(shift.dayId, [...(byDay.get(shift.dayId) ?? []), shift]);
  }
  return new Map(
    [...byDay].map(([dayId, dayShifts]) => [
      dayId,
      buildDayShiftBoundaries(
        { date: new Date(dayShifts[0].dayDate) },
        dayShifts.map((shift) => ({
          capacity: shift.capacity,
          targetStartsAt: new Date(shift.targetStartsAt),
          targetEndsAt: new Date(shift.targetEndsAt),
        })),
        sizeMinutes,
      ),
    ]),
  );
}

/**
 * Schichten-Tabelle des Events (#150 ff.) — oberhalb Tag- und Schichten-
 * Filter, plus ein Umschalter in die zeilenweise Schnellbearbeitung
 * (`ShiftTableEditor`). Der bestehende Schicht-anlegen/-bearbeiten-Dialog
 * bleibt unverändert die Grundlage der Einzelbearbeitung.
 */
export function ShiftTableSection({
  eventId,
  helperPhase,
  days,
  shifts,
  helperRoles,
  shiftSizeMinutes,
}: {
  eventId: string;
  helperPhase: HelperPhase;
  days: EventDayOption[];
  shifts: ShiftRow[];
  helperRoles: HelperRoleOption[];
  shiftSizeMinutes: number;
}) {
  const [filters, setFilters] = useState<ShiftFilters>(NO_SHIFT_FILTERS);
  const [editing, setEditing] = useState(false);
  const boundariesByDay = boundariesByDayOf(shifts, shiftSizeMinutes);

  const filteredShifts = shifts.filter((shift) => {
    if (filters.dayId !== "alle" && shift.dayId !== filters.dayId) return false;
    if (filters.roleId !== "alle" && shift.roleId !== filters.roleId)
      return false;
    if (filters.fillLevel === "unvollstaendig") {
      if (fillOf(shift, boundariesByDay).isFull) return false;
    }
    return true;
  });

  return (
    <div className="flex flex-col gap-3">
      {editing ? (
        <ShiftTableEditor
          eventId={eventId}
          days={days}
          shifts={shifts}
          helperRoles={helperRoles}
          filters={filters}
          onFiltersChange={setFilters}
          onCancel={() => setEditing(false)}
          onSaved={() => setEditing(false)}
        />
      ) : (
        <>
          <ShiftFilterBar
            days={days}
            helperRoles={helperRoles}
            filters={filters}
            onChange={setFilters}
            showFillLevel
            actions={
              <>
                <RequestShiftsToggle
                  eventId={eventId}
                  helperPhase={helperPhase}
                />
                <ShiftMatrixDialog
                  key={shifts.map((shift) => shift.id).join(",")}
                  eventId={eventId}
                  days={days}
                  shifts={shifts}
                  helperRoles={helperRoles}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setEditing(true)}
                  disabled={shifts.length === 0}
                >
                  <Pencil className="size-4" />
                  Schichten bearbeiten
                </Button>
              </>
            }
          />
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Tag</TableHead>
                  <TableHead>Rolle</TableHead>
                  <TableHead>Ziel-Zeitraum</TableHead>
                  <TableHead>Füllstand</TableHead>
                  <TableHead />
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredShifts.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-muted-foreground text-center"
                    >
                      {shifts.length === 0
                        ? "Noch keine Schichten angelegt."
                        : "Keine Schichten für diese Filter."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredShifts.map((shift) => {
                    const fillLevel = fillOf(shift, boundariesByDay);
                    const target =
                      shift.capacity === 0
                        ? listRoleTargetOf(shift.storedCapacity ?? 0)
                        : null;
                    const targetReached =
                      shift.capacity === 0
                        ? isListRoleTargetReached(
                            fillLevel.booked,
                            shift.storedCapacity ?? 0,
                          )
                        : fillLevel.isFull;
                    return (
                      <TableRow
                        key={shift.id}
                        // Ziel erreicht/übererfüllt (#913): Zeile in Success mit
                        // Deckkraft, damit es nicht aufdringlich wirkt.
                        className={
                          targetReached
                            ? "bg-emerald-500/15 dark:bg-emerald-400/15"
                            : undefined
                        }
                        data-target-reached={targetReached || undefined}
                      >
                        <TableCell className="text-muted-foreground">
                          {formatWeekdayDate(shift.dayDate)}
                        </TableCell>
                        <TableCell>{shift.roleName}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatTimeRange(
                            shift.targetStartsAt,
                            shift.targetEndsAt,
                          )}
                        </TableCell>
                        <TableCell>
                          {shift.capacity === 0 ? (
                            // Rollen ohne Schichtplanung (#829): Anzahl / Zielwert
                            // (#913), ältere Schichten ohne Zielwert: Anzahl / ∞.
                            <span
                              aria-label={
                                target === null
                                  ? `${fillLevel.booked} von unbegrenzt`
                                  : `${fillLevel.booked} von Zielwert ${target}`
                              }
                            >
                              {fillLevel.booked} / {target ?? "∞"}
                            </span>
                          ) : (
                            <span
                              aria-label={`${fillLevel.booked} von ${fillLevel.needed} Zeit-Slots besetzt`}
                            >
                              {fillLevel.booked} / {fillLevel.needed}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <ShiftDialog
                            eventId={eventId}
                            shift={shift}
                            helperRoles={helperRoles}
                            days={days}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <ActionButton
                            variant="destructive"
                            size="icon-sm"
                            aria-label="Schicht löschen"
                            confirm="Schicht wirklich löschen? Vorhandene Zuweisungen werden mit entfernt."
                            action={deleteShift.bind(null, shift.id)}
                          >
                            <Trash2 className="size-4" />
                          </ActionButton>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}

/** Schalter "Schichten anfragen" (#676): "Bestätigung angefragt" ein/aus.
 * Aus fällt auf "Helfer gesucht" zurück — Zuweisungen werden für Meeples
 * ausgeblendet, Bestätigungen bleiben erhalten. */
function RequestShiftsToggle({
  eventId,
  helperPhase,
}: {
  eventId: string;
  helperPhase: HelperPhase;
}) {
  const requested = helperPhase === "CONFIRMATION_REQUESTED";
  const buttonText = shiftRequestButtonText(requested);

  return (
    <Explained text={buttonText.hint}>
      <ActionDialog
        refresh
        trigger={
          <Button type="button" variant="outline" size="sm" className="gap-2">
            <Send className="size-4" />
            {buttonText.label}
          </Button>
        }
        title={
          requested ? "Schichtanfrage zurücknehmen?" : "Schichten anfragen?"
        }
        description={
          requested
            ? "Zuweisungen werden für die Meeples wieder ausgeblendet. Bestätigungen bleiben erhalten."
            : "Alle Zuweisungen werden für die Meeples sichtbar und müssen bestätigt werden. (Ich bin fertig mit Planung, jetzt Schichten anfragen.)"
        }
        submitLabel={requested ? "Zurücknehmen" : "Jetzt anfragen"}
        action={() =>
          setEventHelperPhase(
            eventId,
            requested ? "SEEKING" : "CONFIRMATION_REQUESTED",
          )
        }
      />
    </Explained>
  );
}
