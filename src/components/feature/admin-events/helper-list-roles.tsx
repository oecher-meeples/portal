"use client";

import { useRef, type ReactNode } from "react";
import { useDndMonitor, useDraggable, useDroppable } from "@dnd-kit/core";
import { ChevronsLeft, ChevronsRight, Minus, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { PoolMeeple } from "@/components/feature/admin-events/helper-pool-bar";
import { useHelperEntry } from "@/components/feature/admin-events/helper-entry-context";
import type { PlanBooking } from "@/lib/events/shift-plan-types";

export type ListRole = { roleId: string; roleName: string; shiftId: string };

type ListSide = "assigned" | "available";

/** Drag-Daten eines Listen-Chips (#923) — eigener Typ neben `PoolDragData`.
 * Gültiges Ziel ist nur die jeweils andere Seite derselben Rolle. */
export type ListDragData = {
  type: "list";
  helperId: string;
  isGuest: boolean;
  displayName: string;
  roleId: string;
  side: ListSide;
};

export type ListDropData = {
  type: "list-side";
  roleId: string;
  side: ListSide;
};

export type ListDropAction =
  | { kind: "assign"; role: ListRole; entry: PoolMeeple }
  | { kind: "unassign"; booking: PlanBooking };

/** Wirkung einer Ablage (#923): nur die jeweils andere Seite derselben Rolle
 * wirkt (wie "+"/"−"); gleiche Seite, andere Rolle, Grid oder außerhalb ergeben
 * `null` — ohne Fehlermeldung und ohne Buchung. */
export function resolveListDrop(
  drag: ListDragData | undefined,
  drop: ListDropData | undefined,
  context: { roles: ListRole[]; pool: PoolMeeple[]; bookings: PlanBooking[] },
): ListDropAction | null {
  if (drag?.type !== "list" || drop?.type !== "list-side") return null;
  if (drop.roleId !== drag.roleId || drop.side === drag.side) return null;
  const role = context.roles.find((r) => r.roleId === drag.roleId);
  if (!role) return null;
  if (drop.side === "assigned") {
    const entry = context.pool.find(
      (e) => e.roleId === role.roleId && e.helperId === drag.helperId,
    );
    return entry ? { kind: "assign", role, entry } : null;
  }
  const booking = context.bookings.find(
    (b) => b.roleId === role.roleId && b.helperId === drag.helperId,
  );
  return booking ? { kind: "unassign", booking } : null;
}

/** Zwei Antippen innerhalb dieser Zeit gelten als Doppeltipp (Touch kennt
 * kein verlässliches `dblclick`). */
const DOUBLE_TAP_MS = 300;

/**
 * Rollen ohne Schichtplanung (Erklärer, Aufbau, Abbau …) unter dem
 * Schichtplan-Grid: je Rolle eine Zeile "Rolle [Anzahl-Badge]: zugewiesene Helfer (−)
 * | verfügbare Helfer (+)". Eine Zuweisung belegt die gesamte gemeldete
 * Verfügbarkeit, blockiert aber keine andere Rolle (Füller, andere Rollen
 * haben Vorrang).
 */
export function HelperListRoles({
  roles,
  pool,
  bookings,
  onAssign,
  onUnassign,
  onAssignAll,
  onUnassignAll,
}: {
  roles: ListRole[];
  pool: PoolMeeple[];
  /** Nur Füller-Zuweisungen dieses Tages. */
  bookings: PlanBooking[];
  onAssign: (role: ListRole, entry: PoolMeeple) => void;
  onUnassign: (booking: PlanBooking) => void;
  /** Alle verfügbaren Helfer der Rolle auf einmal zuweisen (#820). */
  onAssignAll: (role: ListRole, entries: PoolMeeple[]) => void;
  /** Alle Zuweisungen der Rolle auf einmal entfernen (#820). */
  onUnassignAll: (bookings: PlanBooking[]) => void;
}) {
  // Ablage auf der anderen Seite derselben Rolle = dieselbe Wirkung wie "+"/"−";
  // alles andere (gleiche Seite, andere Rolle, Grid, außerhalb) ist wirkungslos
  // und ohne Fehlermeldung (#923).
  useDndMonitor({
    onDragEnd(event) {
      const action = resolveListDrop(
        event.active.data.current as ListDragData | undefined,
        event.over?.data.current as ListDropData | undefined,
        { roles, pool, bookings },
      );
      if (action?.kind === "assign") onAssign(action.role, action.entry);
      if (action?.kind === "unassign") onUnassign(action.booking);
    },
  });

  if (roles.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 border-t pt-3">
      {roles.map((role) => {
        const assigned = bookings.filter((b) => b.roleId === role.roleId);
        const assignedIds = new Set(assigned.map((b) => b.helperId));
        const available = pool.filter(
          (entry) =>
            entry.roleId === role.roleId && !assignedIds.has(entry.helperId),
        );
        return (
          <div
            key={role.roleId}
            className="flex flex-wrap items-stretch gap-x-4 gap-y-1.5"
          >
            <span className="flex w-40 shrink-0 items-center gap-2 pt-0.5 text-sm font-medium">
              {role.roleName}
              <Badge aria-label={`${assigned.length} zugewiesen`}>
                {assigned.length}
              </Badge>
            </span>
            <DropSide
              roleId={role.roleId}
              side="assigned"
              label={`${role.roleName}: zugewiesene Helfer`}
            >
              {assigned.length === 0 && (
                <li className="text-muted-foreground pt-1 text-xs">
                  Niemand zugewiesen
                </li>
              )}
              {assigned.map((booking) => (
                <li key={booking.id}>
                  <Chip
                    name={booking.displayName}
                    colorKey={booking.helperId}
                    drag={{
                      id: `list::${role.roleId}::assigned::${booking.helperId}`,
                      data: {
                        type: "list",
                        helperId: booking.helperId,
                        isGuest: booking.isGuest,
                        displayName: booking.displayName,
                        roleId: role.roleId,
                        side: "assigned",
                      },
                    }}
                    actionLabel={`${booking.displayName} entfernen`}
                    icon={<Minus className="size-3" />}
                    onClick={() => onUnassign(booking)}
                  />
                </li>
              ))}
            </DropSide>
            <div className="border-l-border flex flex-col justify-center self-stretch border-l">
              <div className="bg-background -ml-3.5 flex flex-col gap-1 py-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-xs"
                  aria-label={`${role.roleName}: alle entfernen`}
                  title="Alle entfernen"
                  disabled={assigned.length === 0}
                  onClick={() => onUnassignAll(assigned)}
                >
                  <ChevronsRight className="size-3" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-xs"
                  aria-label={`${role.roleName}: alle zuweisen`}
                  title="Alle zuweisen"
                  disabled={available.length === 0}
                  onClick={() => onAssignAll(role, available)}
                >
                  <ChevronsLeft className="size-3" />
                </Button>
              </div>
            </div>
            <DropSide
              roleId={role.roleId}
              side="available"
              label={`${role.roleName}: verfügbare Helfer`}
            >
              {available.length === 0 && (
                <li className="text-muted-foreground pt-1 text-xs">
                  Niemand verfügbar
                </li>
              )}
              {available.map((entry) => (
                <li key={entry.helperId}>
                  <Chip
                    name={entry.displayName}
                    colorKey={entry.helperId}
                    drag={{
                      id: `list::${role.roleId}::available::${entry.helperId}`,
                      data: {
                        type: "list",
                        helperId: entry.helperId,
                        isGuest: entry.isGuest,
                        displayName: entry.displayName,
                        roleId: role.roleId,
                        side: "available",
                      },
                    }}
                    actionLabel={`${entry.displayName} zuweisen`}
                    icon={<Plus className="size-3" />}
                    onClick={() => onAssign(role, entry)}
                  />
                </li>
              ))}
            </DropSide>
          </div>
        );
      })}
    </div>
  );
}

/** Eine Seite einer Listenrolle als Ablageziel; beim Ziehen eines Chips der
 * anderen Seite derselben Rolle hervorgehoben (#923). */
function DropSide({
  roleId,
  side,
  label,
  children,
}: {
  roleId: string;
  side: ListSide;
  label: string;
  children: ReactNode;
}) {
  const { setNodeRef, isOver, active } = useDroppable({
    id: `list-side::${roleId}::${side}`,
    data: { type: "list-side", roleId, side } satisfies ListDropData,
  });
  const drag = active?.data.current as ListDragData | undefined;
  const valid =
    drag?.type === "list" && drag.roleId === roleId && drag.side !== side;
  return (
    <ul
      ref={setNodeRef}
      className={`flex min-h-8 min-w-48 flex-1 flex-wrap content-start gap-1 rounded transition-colors ${
        valid
          ? isOver
            ? "bg-primary/20 ring-primary ring-2"
            : "bg-primary/5"
          : ""
      }`}
      aria-label={label}
    >
      {children}
    </ul>
  );
}

function Chip({
  name,
  colorKey,
  drag,
  actionLabel,
  icon,
  onClick,
}: {
  name: string;
  colorKey: string;
  drag: { id: string; data: ListDragData };
  actionLabel: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  const look = useHelperEntry(colorKey);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable(drag);
  const lastTap = useRef(0);

  // Doppeltipp (Touch): zwei Tipps kurz hintereinander wechseln die Seite.
  // Maus/Stift nutzen `dblclick`.
  function handlePointerUp(event: React.PointerEvent) {
    if (event.pointerType === "mouse") return;
    const now = Date.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0;
      onClick();
    } else {
      lastTap.current = now;
    }
  }

  return (
    <span
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      title={look.title}
      style={look.style}
      onDoubleClick={onClick}
      onPointerUp={handlePointerUp}
      className={`inline-flex cursor-grab touch-manipulation items-center gap-1 rounded py-0.5 pr-0.5 pl-2 text-xs font-medium select-none ${look.className} ${isDragging ? "opacity-40" : ""}`}
    >
      {name}
      <Button
        type="button"
        variant="outline"
        size="icon-xs"
        aria-label={actionLabel}
        // Ein Klick auf den Button löst genau eine Aktion aus — kein
        // zusätzlicher Doppelklick-/Doppeltipp-Wechsel am Chip.
        onDoubleClick={(event) => event.stopPropagation()}
        onPointerUp={(event) => event.stopPropagation()}
        onClick={onClick}
      >
        {icon}
      </Button>
    </span>
  );
}
