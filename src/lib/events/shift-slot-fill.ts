import { boundaryIndex } from "@/lib/events/shift-slots";

/** Besetzte und benötigte Zeit-Slots (#966). */
export type SlotFill = { booked: number; needed: number };

type FillShift = {
  capacity: number;
  targetStartsAt: Date;
  targetEndsAt: Date;
};
type FillBooking = { startsAt: Date; endsAt: Date };

/**
 * Füllstand einer Schicht in Zeit-Slots des Schicht-Rasters (`boundaries`,
 * siehe `shift-slots.ts`): benötigt = Slots im Ziel-Zeitraum × Stellenzahl,
 * besetzt = je Slot die Buchungen, die ihn ganz abdecken (höchstens die
 * Stellenzahl). Ohne Raster-Slot im Ziel-Zeitraum zählt der Zeitraum als ein
 * Slot.
 */
export function computeShiftSlotFill(
  shift: FillShift,
  bookings: FillBooking[],
  boundaries: Date[],
): SlotFill {
  const first = boundaryIndex(boundaries, shift.targetStartsAt, "floor");
  const last = boundaryIndex(boundaries, shift.targetEndsAt, "ceil");
  const slots: { start: Date; end: Date }[] = [];
  for (let index = first; index < last; index++) {
    slots.push({ start: boundaries[index], end: boundaries[index + 1] });
  }
  if (slots.length === 0) {
    slots.push({ start: shift.targetStartsAt, end: shift.targetEndsAt });
  }
  let booked = 0;
  for (const slot of slots) {
    const covering = bookings.filter(
      (booking) =>
        booking.startsAt.getTime() <= slot.start.getTime() &&
        booking.endsAt.getTime() >= slot.end.getTime(),
    ).length;
    booked += Math.min(covering, shift.capacity);
  }
  return { booked, needed: slots.length * shift.capacity };
}
