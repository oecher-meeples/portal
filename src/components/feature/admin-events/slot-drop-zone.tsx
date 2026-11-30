"use client";

import { useDroppable } from "@dnd-kit/core";
import { cn } from "@/lib/utils/cn";
import type { RoleColumnGroup } from "@/lib/events/shift-plan";
import type { PlanDay } from "@/lib/events/shift-plan-types";

export type RoleDropData = {
  type: "role-column";
  dayId: string;
  roleId: string;
  shiftId: string;
  /** Der Zeitslot unter dem Zeiger (#816) - ISO-Zeitpunkte. */
  slotStartsAt: string;
  slotEndsAt: string;
};

/** Der gerade aus dem Pool gezogene Helfer samt gemeldeter Verfuegbarkeit. */
export type ActiveHelperDrag = {
  helperId: string;
  roleId: string;
  startsAt: string;
  endsAt: string;
};

export function SlotDropZone({
  day,
  group,
  shiftId,
  row,
  slot,
  valid,
  onContextMenu,
}: {
  day: PlanDay;
  group: RoleColumnGroup;
  shiftId: string;
  /** Rechtsklick auf den Slot (#826), Mausposition im Viewport. */
  onContextMenu: (x: number, y: number) => void;
  /** Grid-Zeile dieses Zeitslots. */
  row: number;
  slot: { start: Date; end: Date };
  /** `null` ohne passenden Drag; sonst, ob der Slot fuer den gezogenen Helfer
   * gueltig ist (Verfuegbarkeit, keine Ueberschneidung, Platz frei). */
  valid: boolean | null;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `role::${day.id}::${group.roleId}::${shiftId}::${row}`,
    data: {
      type: "role-column",
      dayId: day.id,
      roleId: group.roleId,
      shiftId,
      slotStartsAt: slot.start.toISOString(),
      slotEndsAt: slot.end.toISOString(),
    } satisfies RoleDropData,
  });
  const style = {
    gridColumn: `${group.startColumn + 2} / span ${group.capacity}`,
    gridRow: `${row} / ${row + 1}`,
  };

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        onContextMenu={(event) => {
          event.preventDefault();
          onContextMenu(event.clientX, event.clientY);
        }}
      />
      {isOver && valid !== null && (
        <div
          className={cn(
            "pointer-events-none",
            valid ? "bg-primary/20" : "bg-destructive/15",
          )}
          style={style}
        />
      )}
    </>
  );
}
