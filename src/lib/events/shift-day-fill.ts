/** Besetzungsgrad eines Event-Tages (#922): Buchungen / geplante Plätze über
 * alle Rollen — reine Zählung, unabhängig davon, ob der Zielzeitraum lückenlos
 * abgedeckt ist (anders als `computeShiftFillStatus`). */
export type DayFill = {
  booked: number;
  places: number;
  /** Ganze Prozent, abgerundet (100 % nur bei voller Besetzung). */
  percent: number;
};

/** Rollen ohne Schichtplanung (`capacity = 0`) zählen mit ihrem Zielwert
 * (#913); überbuchte Schichten höchstens mit ihrer Kapazität. `null`, wenn der
 * Tag keine geplanten Plätze hat. */
export function computeDayFill(
  shifts: { id: string; capacity: number; targetValue?: number }[],
  bookings: { shiftId: string }[],
): DayFill | null {
  let booked = 0;
  let places = 0;
  for (const shift of shifts) {
    const shiftPlaces =
      shift.capacity > 0 ? shift.capacity : (shift.targetValue ?? 0);
    if (shiftPlaces <= 0) continue;
    const count = bookings.filter((b) => b.shiftId === shift.id).length;
    booked += Math.min(count, shiftPlaces);
    places += shiftPlaces;
  }
  if (places === 0) return null;
  return { booked, places, percent: Math.floor((booked / places) * 100) };
}
