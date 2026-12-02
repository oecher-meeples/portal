"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  buildRoleColumns,
  totalColumnCount,
  isSlotStaffable,
  resolveSelectedTimeRange,
  shiftGridRows,
  type RoleColumnGroup,
} from "@/lib/events/shift-plan";
import {
  boundaryIndex,
  buildDayShiftBoundaries,
} from "@/lib/events/shift-slots";
import {
  assignColumns,
  listBookableHelpers,
  planSlotDrop,
} from "@/lib/events/shift-drop";
import { isRoleFullyCovered } from "@/lib/events/shift-role-coverage";
import { formatTimePlain } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { RowHeightHandle } from "@/components/feature/admin-events/row-height-handle";
import type { HelperLoad } from "@/lib/events/helper-overview";
import {
  SlotDropZone,
  type ActiveHelperDrag,
} from "@/components/feature/admin-events/slot-drop-zone";
import { SlotContextMenu } from "@/components/feature/admin-events/slot-context-menu";
import type { PoolMeeple } from "@/components/feature/admin-events/helper-pool-bar";
import type {
  PlanDay,
  PlanShift,
  PlanBooking,
} from "@/lib/events/shift-plan-types";
import {
  AssignedBlock,
  SHIFT_ROW_HEIGHT_PX,
} from "@/components/feature/admin-events/assigned-block";

export function ShiftPlanGrid({
  day,
  shifts,
  bookings,
  onUnassign,
  onResize,
  onMove,
  onSelectRange,
  activeDrag,
  shiftSizeMinutes,
  pool,
  hiddenRoleIds,
  poolFilterActive = false,
  helperLoad,
  onBookHelper,
  rowHeight,
  onRowHeightChange,
}: {
  day: PlanDay;
  shifts: PlanShift[];
  bookings: PlanBooking[];
  /** Entf-Taste bzw. sichtbarer Button auf einem fokussierten Block (#161
   * Unassign) — zielt auf die konkrete Buchung, nicht nur (shiftId, helperId),
   * da ein Meeple mehrere Blöcke auf derselben Schicht haben kann. */
  onUnassign: (booking: PlanBooking) => void;
  /** Griffpunkte oben/unten auf einem fokussierten Block (#160 Resize). */
  onResize: (booking: PlanBooking, startsAt: Date, endsAt: Date) => void;
  /** Der ganze Block wurde verschoben (#Schichtplan-Grid-Spaltenwechsel) —
   * Zeit und/oder Spalte innerhalb derselben Rollen-Spaltengruppe. */
  onMove: (
    booking: PlanBooking,
    startsAt: Date,
    endsAt: Date,
    slotIndex: number,
  ) => void;
  /** Zellen von-bis in der Uhrzeiten-Spalte selektiert und bestätigt
   * (Schicht-Schnellanlage) — öffnet den Schicht-anlegen-Dialog mit
   * vorausgefüllter Ziel-Zeit. */
  onSelectRange: (startsAt: Date, endsAt: Date) => void;
  /** Der gerade gezogene Helfer - der Zeitslot unter dem Zeiger wird ueber
   * die ganze Rollen-Gruppe hervorgehoben (#816), ungueltige Slots abweichend. */
  activeDrag: ActiveHelperDrag | null;
  /** Schichtgröße aus den Einstellungen (#768) — bestimmt die Zeilen. */
  shiftSizeMinutes: number;
  /** Verfügbare Helfer dieses Tages — Kandidaten im Rechtsklick-Menü (#826). */
  pool: PoolMeeple[];
  /** Ausgeblendete Rollen-Spalten (#914) — Kollisionsprüfung nutzt weiter alle `shifts`/`bookings`. */
  hiddenRoleIds?: ReadonlySet<string>;
  /** Meeple-Filter aktiv: das Slot-Menü weist darauf hin, wenn niemand übrig bleibt. */
  poolFilterActive?: boolean;
  /** Auslastung je Helfer für die Punkte im Menü (#832). */
  helperLoad: HelperLoad;
  /** Zeilenhöhe in px, per Griff am unteren Rand veränderbar (#834). */
  rowHeight: number;
  onRowHeightChange: (rowHeight: number) => void;
  /** Bucht einen Helfer aus dem Rechtsklick-Menü in den Slot ein. */
  onBookHelper: (
    shift: PlanShift,
    slot: { start: Date; end: Date },
    entry: PoolMeeple,
  ) => void;
}) {
  const [slotMenu, setSlotMenu] = useState<{
    x: number;
    y: number;
    shift: PlanShift;
    slot: { start: Date; end: Date };
  } | null>(null);
  const [drag, setDrag] = useState<{
    anchor: number;
    current: number;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!isDragging) return;
    function handleUp() {
      setIsDragging(false);
    }
    window.addEventListener("mouseup", handleUp);
    return () => window.removeEventListener("mouseup", handleUp);
  }, [isDragging]);
  // #768: Zeilen sind ganze Schichten, nicht 30-Minuten-Schritte.
  const boundaries = buildDayShiftBoundaries(
    { date: new Date(day.date) },
    shifts.map((shift) => ({
      capacity: shift.capacity,
      targetStartsAt: new Date(shift.targetStartsAt),
      targetEndsAt: new Date(shift.targetEndsAt),
    })),
    shiftSizeMinutes,
  );
  const timeSlots = boundaries.slice(0, -1);
  const visibleShifts = hiddenRoleIds
    ? shifts.filter((shift) => !hiddenRoleIds.has(shift.roleId))
    : shifts;
  const columns = buildRoleColumns(visibleShifts);
  const columnCount = totalColumnCount(columns);

  const targetRangesByRole = new Map<
    string,
    { targetStartsAt: Date; targetEndsAt: Date }[]
  >();
  for (const shift of shifts) {
    const list = targetRangesByRole.get(shift.roleId) ?? [];
    list.push({
      targetStartsAt: new Date(shift.targetStartsAt),
      targetEndsAt: new Date(shift.targetEndsAt),
    });
    targetRangesByRole.set(shift.roleId, list);
  }

  if (columnCount === 0) {
    return (
      <p className="text-muted-foreground py-4 text-sm">
        Für diesen Tag sind noch keine Schichten angelegt.
      </p>
    );
  }

  // Spalte je Buchung (#816): gesetzter Wert, sonst linkeste zeitlich freie.
  const columnCache = new Map<string, Map<string, number>>();
  const columnOf = (roleId: string, group: RoleColumnGroup) => {
    let cached = columnCache.get(roleId);
    if (!cached) {
      cached = assignColumns(
        bookings.filter((b) => b.roleId === roleId),
        group.capacity,
      );
      columnCache.set(roleId, cached);
    }
    return cached;
  };

  const rowForTime = (iso: string) => boundaryIndex(boundaries, new Date(iso));

  return (
    <div>
      <div
        className="overflow-auto rounded-lg border"
        // Unterhalb der Standardhöhe begrenzt; vergrößert wächst die Tabelle frei.
        style={{
          maxHeight: rowHeight > SHIFT_ROW_HEIGHT_PX ? undefined : "80vh",
        }}
      >
        <div
          className="grid"
          style={{
            gridTemplateColumns: `5rem repeat(${columnCount}, minmax(4rem, 1fr))`,
            gridTemplateRows: `auto repeat(${timeSlots.length}, ${rowHeight}px)`,
          }}
        >
          <div
            className="bg-muted/50 sticky top-0 z-20 border-b"
            style={{ gridRow: 1 }}
          />
          {columns.map((group) => {
            const fullyCovered = isRoleFullyCovered(group, shifts, bookings);
            return (
              <div
                key={group.roleId}
                title={
                  fullyCovered
                    ? "Voll geplant — lückenlos abgedeckt"
                    : undefined
                }
                className={`sticky top-0 z-20 border-b border-l px-2 py-1.5 text-center text-xs font-semibold ${
                  fullyCovered
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                    : "bg-muted/50"
                }`}
                style={{ gridColumn: `span ${group.capacity}`, gridRow: 1 }}
              >
                {group.roleName}
              </div>
            );
          })}

          {timeSlots.map((slot, rowIndex) => {
            const selected =
              drag !== null &&
              rowIndex >= Math.min(drag.anchor, drag.current) &&
              rowIndex <= Math.max(drag.anchor, drag.current);
            return (
              <div key={slot.toISOString()} className="contents">
                <div
                  className={cn(
                    "text-muted-foreground border-b px-2 py-1 text-right font-mono text-xs select-none",
                    "hover:bg-primary/10 cursor-pointer",
                    selected && "bg-primary/15",
                  )}
                  style={{ gridRow: rowIndex + 2 }}
                  onMouseDown={() => {
                    setDrag({ anchor: rowIndex, current: rowIndex });
                    setIsDragging(true);
                  }}
                  onMouseEnter={() => {
                    if (!isDragging) return;
                    setDrag((current) =>
                      current ? { ...current, current: rowIndex } : current,
                    );
                  }}
                >
                  {formatTimePlain(slot.toISOString())}
                  <br />
                  <span className="opacity-60">
                    {formatTimePlain(boundaries[rowIndex + 1].toISOString())}
                  </span>
                </div>
                {columns.flatMap((group) => {
                  // Mitte der Schicht statt ihres Beginns: ein Zielfenster, das
                  // nur eine halbe Schicht abdeckt, färbt sie sonst nicht ein.
                  const staffable = isSlotStaffable(
                    new Date(
                      (slot.getTime() + boundaries[rowIndex + 1].getTime()) / 2,
                    ),
                    targetRangesByRole.get(group.roleId) ?? [],
                  );
                  return Array.from({ length: group.capacity }, (_, index) => (
                    <div
                      key={`${group.roleId}-${index}`}
                      className={cn(
                        "border-b border-l",
                        !staffable && "bg-muted/40",
                      )}
                      style={{
                        gridColumn: group.startColumn + 2 + index,
                        gridRow: rowIndex + 2,
                      }}
                    />
                  ));
                })}
              </div>
            );
          })}

          {shifts.map((shift) => {
            const group = columns.find((g) => g.roleId === shift.roleId);
            if (!group) return null;
            const shiftRows = shiftGridRows(
              {
                targetStartsAt: new Date(shift.targetStartsAt),
                targetEndsAt: new Date(shift.targetEndsAt),
              },
              boundaries,
            );
            // Eine Drop-Zone je Zeitslot (#816): der Slot unter dem Zeiger
            // bestimmt die Buchungszeit.
            return Array.from(
              { length: shiftRows.rowEnd - shiftRows.rowStart },
              (_, offset) => {
                const row = shiftRows.rowStart + offset;
                const slot = {
                  start: boundaries[row - 2],
                  end: boundaries[row - 1],
                };
                const plan =
                  activeDrag && activeDrag.roleId === group.roleId
                    ? planSlotDrop({
                        slot,
                        shift,
                        shifts,
                        bookings,
                        helperId: activeDrag.helperId,
                        availability: {
                          start: new Date(activeDrag.startsAt),
                          end: new Date(activeDrag.endsAt),
                        },
                      })
                    : null;
                return (
                  <SlotDropZone
                    key={`drop-${shift.id}-${row}`}
                    day={day}
                    group={group}
                    shiftId={shift.id}
                    row={row}
                    slot={slot}
                    valid={plan === null ? null : !("error" in plan)}
                    onContextMenu={(x, y) => setSlotMenu({ x, y, shift, slot })}
                  />
                );
              },
            );
          })}

          {bookings.map((booking) => {
            const group = columns.find((g) => g.roleId === booking.roleId);
            if (!group) return null;
            const slot = columnOf(booking.roleId, group).get(booking.id) ?? 0;
            const rowStart = Math.max(2, rowForTime(booking.startsAt) + 2);
            const rowEnd = Math.max(
              rowStart + 1,
              rowForTime(booking.endsAt) + 2,
            );
            return (
              <AssignedBlock
                key={booking.id}
                booking={booking}
                gridColumn={group.startColumn + 2 + slot}
                columnStart={group.startColumn + 2}
                columnCount={group.capacity}
                rowStart={rowStart}
                rowEnd={rowEnd}
                maxRow={boundaries.length + 1}
                rowHeightPx={rowHeight}
                boundaries={boundaries}
                onUnassign={onUnassign}
                onResize={onResize}
                onMove={onMove}
              />
            );
          })}

          {drag &&
            !isDragging &&
            (() => {
              const { startsAt, endsAt } = resolveSelectedTimeRange(
                boundaries,
                drag.anchor,
                drag.current,
              );
              return (
                <div
                  className="bg-popover text-popover-foreground z-10 flex items-center gap-2 self-start justify-self-start rounded-md border px-3 py-1.5 text-xs shadow-md"
                  style={{
                    gridColumn: "1 / -1",
                    gridRow: Math.min(drag.anchor, drag.current) + 2,
                  }}
                >
                  <span>
                    Schicht für {formatTimePlain(startsAt.toISOString())}–
                    {formatTimePlain(endsAt.toISOString())} anlegen?
                  </span>
                  <Button
                    size="sm"
                    onClick={() => {
                      onSelectRange(startsAt, endsAt);
                      setDrag(null);
                    }}
                  >
                    Anlegen
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Auswahl verwerfen"
                    onClick={() => setDrag(null)}
                  >
                    <X className="size-3.5" />
                  </Button>
                </div>
              );
            })()}
        </div>
        {slotMenu && (
          <SlotContextMenu
            x={slotMenu.x}
            y={slotMenu.y}
            slotLabel={`${formatTimePlain(slotMenu.slot.start.toISOString())} – ${formatTimePlain(slotMenu.slot.end.toISOString())}`}
            options={listBookableHelpers({
              slot: slotMenu.slot,
              shift: slotMenu.shift,
              shifts,
              bookings,
              pool,
            })}
            helperLoad={helperLoad}
            filterActive={poolFilterActive}
            onBook={(option) => {
              const entry = pool.find(
                (candidate) =>
                  candidate.helperId === option.helperId &&
                  candidate.roleId === slotMenu.shift.roleId,
              );
              if (entry) onBookHelper(slotMenu.shift, slotMenu.slot, entry);
            }}
            onClose={() => setSlotMenu(null)}
          />
        )}
      </div>
      <RowHeightHandle
        rowHeight={rowHeight}
        rowCount={timeSlots.length}
        onChange={onRowHeightChange}
      />
    </div>
  );
}
