import {
  computeShiftSlotFill,
  type SlotFill,
} from "@/lib/events/shift-slot-fill";

/** Besetzungsgrad eines Event-Tages oder einer Rolle (#922, #966): besetzte
 * Zeit-Slots / benötigte Zeit-Slots der Schichten. */
export type DayFill = {
  booked: number;
  places: number;
  /** Ganze Prozent, abgerundet (100 % nur bei voller Besetzung). */
  percent: number;
};

/** Rollen mit Schichtplanung zählen in Zeit-Slots (`computeShiftSlotFill`,
 * #966). Rollen ohne Schichtplanung (`capacity = 0`) zählen weiter mit ihrem
 * Zielwert gegen die Buchungsanzahl (#913), überbucht höchstens mit dem
 * Zielwert. `null`, wenn nichts geplant ist. */
export function computeDayFill(
  shifts: {
    id: string;
    capacity: number;
    targetValue?: number;
    targetStartsAt: Date;
    targetEndsAt: Date;
  }[],
  bookings: { shiftId: string; startsAt: Date; endsAt: Date }[],
  boundaries: Date[],
): DayFill | null {
  const total: SlotFill = { booked: 0, needed: 0 };
  for (const shift of shifts) {
    const own = bookings.filter((b) => b.shiftId === shift.id);
    if (shift.capacity > 0) {
      const fill = computeShiftSlotFill(shift, own, boundaries);
      total.booked += fill.booked;
      total.needed += fill.needed;
      continue;
    }
    const target = shift.targetValue ?? 0;
    if (target <= 0) continue;
    total.booked += Math.min(own.length, target);
    total.needed += target;
  }
  if (total.needed === 0) return null;
  return {
    booked: total.booked,
    places: total.needed,
    percent: Math.floor((total.booked / total.needed) * 100),
  };
}
