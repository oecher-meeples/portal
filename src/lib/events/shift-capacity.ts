import { computeShiftCoverage } from "@/lib/events/shift-plan";

/** Wirksame Kapazität: Rollen ohne Schichtplanung (`hasShifts = false`)
 * haben immer 0 (= unbegrenzt) — auch für Schichten, die vor dem Umstellen der
 * Rolle mit einer Kapazität angelegt wurden. */
export function effectiveShiftCapacity(shift: {
  capacity: number;
  role: { hasShifts: boolean };
}): number {
  return shift.role.hasShifts ? shift.capacity : 0;
}

/** Standard-Zielwert einer Schicht ohne Schichtplanung (#913). */
export const DEFAULT_LIST_ROLE_TARGET = 15;

/** Zielwert aus der gespeicherten `capacity` einer Listen-Rollen-Schicht
 * (#913): `capacity` trägt dort den Zielwert; ältere Schichten mit
 * `capacity = 0` (früher „unbegrenzt“) haben keinen. */
export function listRoleTargetOf(storedCapacity: number): number | null {
  return storedCapacity > 0 ? storedCapacity : null;
}

/** Beim Wechsel der Rolle im Formular: die untypische Voreinstellung der
 * anderen Rollenart (1 Stelle ↔ Zielwert 15) mitnehmen, eigene Eingaben
 * bleiben unverändert (#913). */
export function adjustCapacityForRole(
  current: string,
  roleId: string,
  roles: { id: string; hasShifts: boolean }[],
): string {
  const isList = roles.find((role) => role.id === roleId)?.hasShifts === false;
  if (isList && current === "1") return String(DEFAULT_LIST_ROLE_TARGET);
  if (!isList && current === String(DEFAULT_LIST_ROLE_TARGET)) return "1";
  return current;
}

/** Ziel erreicht oder übererfüllt — rein visuell, blockiert keine Buchung. */
export function isListRoleTargetReached(
  booked: number,
  storedCapacity: number,
): boolean {
  const target = listRoleTargetOf(storedCapacity);
  return target !== null && booked >= target;
}

/**
 * Füllstand einer Schicht — jede Zuweisung zählt zur Kapazität, unabhängig
 * vom Bestätigungsstatus (`confirmedAt`, siehe `docs/adr/0006`). Reine
 * Funktion, damit sie sowohl im Admin-Editor (Füllstand-Anzeige) als auch
 * im Helferplan (eigene Zuweisungen) ohne Duplikat wiederverwendbar ist.
 */
export function computeShiftFillLevel(
  shift: { capacity: number },
  bookings: unknown[],
): { booked: number; capacity: number; isFull: boolean } {
  const booked = bookings.length;
  return {
    booked,
    capacity: shift.capacity,
    isFull: booked >= shift.capacity,
  };
}

/**
 * Füllstand inkl. lückenfreier Abdeckung (#677): "voll" gilt erst, wenn die
 * Anzahl erreicht ist **und** die Buchungen den Ziel-Zeitraum ohne Lücke
 * abdecken. Erreichte Anzahl bei Lücke → `hasGap` (Warnung, nicht blockierend).
 */
export function computeShiftFillStatus(
  shift: { capacity: number; targetStartsAt: Date; targetEndsAt: Date },
  bookings: { startsAt: Date; endsAt: Date }[],
): {
  booked: number;
  capacity: number;
  countReached: boolean;
  hasGap: boolean;
  isFull: boolean;
} {
  const {
    booked,
    capacity,
    isFull: countReached,
  } = computeShiftFillLevel(shift, bookings);
  const covered = computeShiftCoverage(shift, bookings);
  return {
    booked,
    capacity,
    countReached,
    hasGap: countReached && !covered,
    isFull: countReached && covered,
  };
}
