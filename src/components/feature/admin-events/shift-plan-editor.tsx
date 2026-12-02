"use client";

import { useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core";
import { PillToggle } from "@/components/ui/pill-toggle";
import { formatWeekdayDayMonth } from "@/lib/utils/format";
import {
  HelperEntryProvider,
  useHelperEntry,
} from "@/components/feature/admin-events/helper-entry-context";
import type {
  PlanDay,
  PlanShift,
  PlanBooking,
} from "@/lib/events/shift-plan-types";
import {
  HelperPoolBar,
  type PoolMeeple,
  type PoolDragData,
} from "@/components/feature/admin-events/helper-pool-bar";
import { SHIFT_ROW_HEIGHT_PX } from "@/components/feature/admin-events/assigned-block";
import { ShiftPlanGrid } from "@/components/feature/admin-events/shift-plan-grid";
import type { RoleDropData } from "@/components/feature/admin-events/slot-drop-zone";
import {
  assignHelperToShift,
  unassignHelperFromShift,
} from "@/components/feature/admin-events/shift-plan-actions";
import { buildRoleColumns } from "@/lib/events/shift-plan";
import type { HelperLoad } from "@/lib/events/helper-overview";
import { planSlotDrop } from "@/lib/events/shift-drop";
import {
  ShiftDialog,
  type HelperRoleOption,
} from "@/components/feature/admin-events/shift-dialog";
import {
  HelperListRoles,
  type ListRole,
} from "@/components/feature/admin-events/helper-list-roles";
import { ShiftPlanCsvExportButton } from "@/components/feature/admin-events/shift-plan-csv-export-button";
import { timeInputValue } from "@/components/ui/time-picker";

export type { PlanDay, PlanShift };

type ActiveDrag = {
  helperId: string;
  isGuest: boolean;
  displayName: string;
  roleId: string;
  startsAt: string;
  endsAt: string;
} | null;

/**
 * Outlook-artiger Schichtplan-Kalender (#157–#161) — Tab pro Event-Tag,
 * Helferpool-Leiste synchron zum Kalender-Spaltenraster darüber, Drag&Drop
 * eines Pool-Helfers auf eine Rollen-Spalte (@dnd-kit) legt eine Zuweisung
 * mit dem Ziel-Zeitraum der Schicht an. Der Pool-Eintrag bleibt danach
 * sichtbar (die Auslastung zeigt der Punkt); Entf-Taste auf einem
 * fokussierten Block entfernt die Zuweisung wieder, dessen Griffpunkte
 * oben/unten strecken/stauchen den Zeitblock (#160 Resize) — beide Pfade
 * teilen sich dieselbe serverseitige Validierung (assignHelperToShift).
 */
export function ShiftPlanEditor({
  eventId,
  days,
  shifts,
  helperRoles,
  pool,
  bookings,
  shiftSizeMinutes,
  helperLoad,
}: {
  eventId: string;
  days: PlanDay[];
  shifts: PlanShift[];
  helperRoles: HelperRoleOption[];
  pool: Record<string, PoolMeeple[]>;
  bookings: Record<string, PlanBooking[]>;
  /** Schichtgröße aus den Einstellungen (#768). */
  shiftSizeMinutes: number;
  /** Gebuchte Minuten je Helfer — Auslastungs-Punkte (#832). */
  helperLoad: HelperLoad;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Ausgewählter Tag steht in der URL (?tag=<dayId>), damit ein Reload auf
  // demselben Tag landet statt immer auf dem ersten.
  const [selectedDayId, setSelectedDayId] = useState(() => {
    const fromUrl = searchParams.get("tag");
    return fromUrl && days.some((day) => day.id === fromUrl)
      ? fromUrl
      : (days[0]?.id ?? "");
  });
  const [activeDrag, setActiveDrag] = useState<ActiveDrag>(null);
  const [error, setError] = useState<string | null>(null);
  /** Zeilenhöhe der Schichtplan-Tabelle, per Griff änderbar (#834). */
  const [rowHeight, setRowHeight] = useState(SHIFT_ROW_HEIGHT_PX);
  /** Aus einer Zellen-Auswahl im Grid heraus programmatisch geöffneter
   * Schicht-anlegen-Dialog (Schnellanlage), vorausgefüllt mit Tag + Ziel-
   * Zeit der Auswahl. */
  const [pendingRange, setPendingRange] = useState<{
    dayId: string;
    startsAt: Date;
    endsAt: Date;
  } | null>(null);

  if (days.length === 0) return null;

  function handleDragStart(dragEvent: DragStartEvent) {
    const data = dragEvent.active.data.current as PoolDragData | undefined;
    if (!data) return;
    const entry = pool[data.dayId]?.find(
      (candidate) =>
        candidate.helperId === data.helperId &&
        candidate.roleId === data.roleId,
    );
    setActiveDrag({
      helperId: data.helperId,
      isGuest: data.isGuest,
      displayName: data.displayName,
      roleId: data.roleId,
      startsAt: entry?.availabilityStartsAt ?? "",
      endsAt: entry?.availabilityEndsAt ?? "",
    });
    setError(null);
  }

  async function handleDragEnd(dragEvent: DragEndEvent) {
    setActiveDrag(null);
    const dragData = dragEvent.active.data.current as PoolDragData | undefined;
    const dropData = dragEvent.over?.data.current as RoleDropData | undefined;
    if (!dragData || !dropData) return;

    if (
      dragData.roleId !== dropData.roleId ||
      dragData.dayId !== dropData.dayId
    ) {
      setError("Diese Rolle passt nicht zur Ziel-Spalte.");
      return;
    }

    const shift = shifts.find((s) => s.id === dropData.shiftId);
    if (!shift) return;

    await bookInSlot(shift, dragData.helperId, dragData.isGuest, {
      start: new Date(dropData.slotStartsAt),
      end: new Date(dropData.slotEndsAt),
    });
  }

  /** Bucht einen Helfer in einen Zeitslot (Drop und Rechtsklick-Menü, #826):
   * der Slot bestimmt die Zeit, die Spalte ist die linkeste freie — dieselbe
   * Prüfung wie die Hervorhebung im Grid (#816/#817). */
  async function bookInSlot(
    shift: PlanShift,
    helperId: string,
    isGuest: boolean,
    slot: { start: Date; end: Date },
  ) {
    setError(null);
    const poolEntry = pool[shift.dayId]?.find(
      (candidate) =>
        candidate.helperId === helperId && candidate.roleId === shift.roleId,
    );
    const plan = planSlotDrop({
      slot,
      shift,
      shifts: shifts.filter(
        (candidate) =>
          candidate.dayId === shift.dayId && candidate.capacity > 0,
      ),
      bookings: bookings[shift.dayId] ?? [],
      helperId,
      availability: poolEntry
        ? {
            start: new Date(poolEntry.availabilityStartsAt),
            end: new Date(poolEntry.availabilityEndsAt),
          }
        : null,
    });
    if ("error" in plan) {
      setError(plan.error);
      return;
    }

    const result = await assignHelperToShift(
      shift.id,
      helperId,
      isGuest,
      slot.start,
      slot.end,
      undefined,
      plan.slotIndex,
    );
    if ("error" in result) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  async function handleAssignListRole(role: ListRole, entry: PoolMeeple) {
    setError(null);
    // Füller: gesamte gemeldete Verfügbarkeit, blockiert nichts.
    const result = await assignHelperToShift(
      role.shiftId,
      entry.helperId,
      entry.isGuest,
      new Date(entry.availabilityStartsAt),
      new Date(entry.availabilityEndsAt),
    );
    if ("error" in result) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  /** Mehrere Zuweisungen nacheinander (#820), danach nur ein Refresh. */
  async function runBulk(
    items: unknown[],
    step: (item: never) => Promise<{ error: string } | object>,
  ) {
    setError(null);
    for (const item of items) {
      const result = await step(item as never);
      if ("error" in result) {
        setError(result.error as string);
        break;
      }
    }
    router.refresh();
  }

  function handleAssignAllListRole(role: ListRole, entries: PoolMeeple[]) {
    return runBulk(entries, (entry: PoolMeeple) =>
      assignHelperToShift(
        role.shiftId,
        entry.helperId,
        entry.isGuest,
        new Date(entry.availabilityStartsAt),
        new Date(entry.availabilityEndsAt),
      ),
    );
  }

  function handleUnassignAll(list: PlanBooking[]) {
    return runBulk(list, (booking: PlanBooking) =>
      unassignHelperFromShift(booking.id, booking.shiftId),
    );
  }

  async function handleUnassign(booking: PlanBooking) {
    setError(null);
    const result = await unassignHelperFromShift(booking.id, booking.shiftId);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  async function handleResize(
    booking: PlanBooking,
    startsAt: Date,
    endsAt: Date,
  ) {
    setError(null);
    // Re-uses assignHelperToShift: dieselben harten Validierungen
    // (Verfügbarkeits-Grenze, keine Überschneidung mit anderen Blöcken der
    // Person) — bookingId sorgt dafür, dass genau dieser Block umterminiert
    // wird statt ein neuer zu entstehen.
    const result = await assignHelperToShift(
      booking.shiftId,
      booking.helperId,
      booking.isGuest,
      startsAt,
      endsAt,
      booking.id,
    );
    if ("error" in result) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  async function handleMove(
    booking: PlanBooking,
    startsAt: Date,
    endsAt: Date,
    slotIndex: number,
  ) {
    setError(null);
    // Zeit und Spalte in einem Rutsch: Zeit läuft über dieselbe Validierung
    // wie Resize, die Spalte ist rein optisch und wird nur mitgeschrieben.
    const result = await assignHelperToShift(
      booking.shiftId,
      booking.helperId,
      booking.isGuest,
      startsAt,
      endsAt,
      booking.id,
      slotIndex,
    );
    if ("error" in result) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  function handleDayChange(dayId: string) {
    setSelectedDayId(dayId);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tag", dayId);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <DndContext
      id="shift-plan-editor"
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <HelperEntryProvider
        load={helperLoad}
        dayDate={days.find((day) => day.id === selectedDayId)?.date ?? ""}
      >
        <div className="flex flex-col gap-2">
          <div className="bg-background sticky top-0 z-30 py-1">
            <PillToggle
              overflow="dropdown"
              ariaLabel="Tag auswählen"
              value={selectedDayId}
              onChange={handleDayChange}
              options={days.map((day) => ({
                value: day.id,
                label: formatWeekdayDayMonth(day.date),
              }))}
            />
          </div>
          {days.map((day) => {
            // Nur der gewählte Tag wird gerendert (keine Tab-Semantik, #915).
            if (day.id !== selectedDayId) return null;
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
            const dayBookings = bookings[day.id] ?? [];
            const columns = buildRoleColumns(gridShifts);
            return (
              <div key={day.id} className="flex flex-col gap-2">
                <div className="flex justify-end gap-2">
                  <ShiftPlanCsvExportButton dayId={day.id} />
                </div>
                {pendingRange?.dayId === day.id && (
                  <ShiftDialog
                    eventId={eventId}
                    helperRoles={helperRoles}
                    days={days}
                    defaultDayId={day.id}
                    defaultStartTime={timeInputValue(
                      pendingRange.startsAt.toISOString(),
                    )}
                    defaultEndTime={timeInputValue(
                      pendingRange.endsAt.toISOString(),
                    )}
                    open
                    onOpenChange={(open) => {
                      if (!open) setPendingRange(null);
                    }}
                  />
                )}
                <HelperPoolBar
                  dayId={day.id}
                  columns={columns}
                  pool={pool[day.id] ?? []}
                  activeHelperId={activeDrag?.helperId ?? null}
                  helperLoad={helperLoad}
                />
                <ShiftPlanGrid
                  day={day}
                  shifts={gridShifts}
                  shiftSizeMinutes={shiftSizeMinutes}
                  bookings={dayBookings.filter((b) => !b.isFiller)}
                  onUnassign={handleUnassign}
                  onResize={handleResize}
                  onMove={handleMove}
                  onSelectRange={(startsAt, endsAt) =>
                    setPendingRange({ dayId: day.id, startsAt, endsAt })
                  }
                  activeDrag={activeDrag}
                  pool={pool[day.id] ?? []}
                  helperLoad={helperLoad}
                  rowHeight={rowHeight}
                  onRowHeightChange={setRowHeight}
                  onBookHelper={(shift, slot, entry) =>
                    bookInSlot(shift, entry.helperId, entry.isGuest, slot)
                  }
                />
                <HelperListRoles
                  roles={listRoles}
                  pool={pool[day.id] ?? []}
                  bookings={dayBookings.filter((b) => b.isFiller)}
                  onAssign={handleAssignListRole}
                  onUnassign={handleUnassign}
                  onAssignAll={handleAssignAllListRole}
                  onUnassignAll={handleUnassignAll}
                />
              </div>
            );
          })}
        </div>
        <DragOverlay>
          {activeDrag && (
            <DragChip
              helperId={activeDrag.helperId}
              displayName={activeDrag.displayName}
            />
          )}
        </DragOverlay>
        {error && <p className="text-destructive text-sm">{error}</p>}
      </HelperEntryProvider>
    </DndContext>
  );
}

/** Der gezogene Helfer — gleiche Farblogik wie Pool und Kalender (#916). */
function DragChip({
  helperId,
  displayName,
}: {
  helperId: string;
  displayName: string;
}) {
  const look = useHelperEntry(helperId);
  return (
    <span
      style={look.style}
      className={`rounded px-2 py-1 text-xs font-medium shadow-lg ${look.className}`}
    >
      {displayName}
    </span>
  );
}
