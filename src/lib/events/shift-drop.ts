import type { PlanBooking, PlanShift } from "@/lib/events/shift-plan-types";

/**
 * Drop-Planung im Schichtplan (#816, #817): Der Zeitslot unter dem Zeiger
 * bestimmt die Buchungszeit; die Spalte ist die am weitesten links stehende
 * freie des Slots. Reine Funktionen, gemeinsam für Drop (Editor) und
 * Hervorhebung beim Drag (Grid).
 */

type Range = { start: Date; end: Date };
type Timed = Pick<PlanBooking, "startsAt" | "endsAt">;

function overlaps(a: Timed, slot: Range): boolean {
  return (
    new Date(a.startsAt).getTime() < slot.end.getTime() &&
    new Date(a.endsAt).getTime() > slot.start.getTime()
  );
}

function rangeOf(booking: Timed): Range {
  return { start: new Date(booking.startsAt), end: new Date(booking.endsAt) };
}

/**
 * Spalte je Buchung innerhalb der Rollen-Gruppe: gesetzter `slotIndex` hat
 * Vorrang (solange er niemanden überlappt), alle übrigen belegen die linkeste
 * zeitlich freie Spalte. Die Reihenfolge der Eingabe ist egal.
 */
export function assignColumns(
  bookings: (Timed & Pick<PlanBooking, "id" | "slotIndex">)[],
  columnCount: number,
): Map<string, number> {
  const columns: Timed[][] = Array.from(
    { length: Math.max(columnCount, 1) },
    () => [],
  );
  const result = new Map<string, number>();
  const isFree = (column: number, booking: Timed) =>
    !columns[column].some((other) => overlaps(other, rangeOf(booking)));
  const place = (column: number, booking: (typeof bookings)[number]) => {
    columns[column].push(booking);
    result.set(booking.id, column);
  };

  const byStart = [...bookings].sort(
    (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
  );
  for (const booking of byStart) {
    if (booking.slotIndex === null || booking.slotIndex < 0) continue;
    const column = Math.min(booking.slotIndex, columns.length - 1);
    if (isFree(column, booking)) place(column, booking);
  }
  for (const booking of byStart) {
    if (result.has(booking.id)) continue;
    const free = columns.findIndex((_, column) => isFree(column, booking));
    place(free >= 0 ? free : 0, booking);
  }
  return result;
}

export type SlotDropPlan = { slotIndex: number } | { error: string };

/**
 * Ob `helperId` im `slot` der Schicht `shift` platziert werden darf und in
 * welche Spalte: innerhalb der gemeldeten Verfügbarkeit, keine zeitliche
 * Überschneidung mit einer anderen Buchung der Person (über alle Rollen),
 * Kapazität der Schicht nicht ausgeschöpft, linkeste freie Spalte der
 * Rollen-Gruppe.
 */
export function planSlotDrop({
  slot,
  shift,
  shifts,
  bookings,
  helperId,
  availability,
}: {
  slot: Range;
  shift: PlanShift;
  /** Alle Grid-Schichten des Tages (bestimmen die Spaltenzahl der Rolle). */
  shifts: PlanShift[];
  /** Alle Buchungen des Tages. */
  bookings: PlanBooking[];
  helperId: string;
  availability: Range | null;
}): SlotDropPlan {
  if (
    !availability ||
    slot.start < availability.start ||
    slot.end > availability.end
  ) {
    return {
      error: "Der Zeitblock liegt außerhalb der gemeldeten Verfügbarkeit.",
    };
  }

  const planned = bookings.filter((booking) => !booking.isFiller);
  if (
    planned.some(
      (booking) => booking.helperId === helperId && overlaps(booking, slot),
    )
  ) {
    return {
      error:
        "Überschneidet sich zeitlich mit einer anderen Zuweisung dieser Person.",
    };
  }

  const columnCount = shifts
    .filter((candidate) => candidate.roleId === shift.roleId)
    .reduce((sum, candidate) => sum + candidate.capacity, 0);
  const roleBookings = planned.filter(
    (booking) => booking.roleId === shift.roleId,
  );
  const columnOf = assignColumns(roleBookings, columnCount);
  const occupied = new Set(
    roleBookings
      .filter((booking) => overlaps(booking, slot))
      .map((booking) => columnOf.get(booking.id)),
  );
  let free = 0;
  while (free < columnCount && occupied.has(free)) free++;

  const shiftTaken = roleBookings.filter(
    (booking) => booking.shiftId === shift.id && overlaps(booking, slot),
  ).length;
  if (shiftTaken >= shift.capacity || free >= columnCount) {
    return { error: "Dieser Zeitslot ist bereits voll besetzt." };
  }
  return { slotIndex: free };
}

/** Helfer, die im `slot` der Schicht eingebucht werden können (#826): Rolle der
 * Spalte, am Tag verfügbar, `planSlotDrop` lässt es zu — dieselbe Prüfung wie
 * beim Drop, nur als Liste. */
export function listBookableHelpers<
  T extends {
    helperId: string;
    roleId: string;
    availabilityStartsAt: string;
    availabilityEndsAt: string;
  },
>(args: {
  slot: Range;
  shift: PlanShift;
  shifts: PlanShift[];
  bookings: PlanBooking[];
  pool: T[];
}): T[] {
  return args.pool.filter(
    (entry) =>
      entry.roleId === args.shift.roleId &&
      !(
        "error" in
        planSlotDrop({
          slot: args.slot,
          shift: args.shift,
          shifts: args.shifts,
          bookings: args.bookings,
          helperId: entry.helperId,
          availability: {
            start: new Date(entry.availabilityStartsAt),
            end: new Date(entry.availabilityEndsAt),
          },
        })
      ),
  );
}
