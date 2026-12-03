/** Shared view types for the Schichtplan-Editor (#157 ff.) — kept separate
 * from shift-plan.ts's pure functions so both shift-plan-editor.tsx and
 * shift-plan-grid.tsx can import them without a component-to-component
 * dependency. */

export type PlanDay = {
  id: string;
  date: string;
  startsAt: string | null;
  endsAt: string | null;
};

export type PlanShift = {
  id: string;
  dayId: string;
  roleId: string;
  roleName: string;
  capacity: number;
  /** Zielwert einer Rolle ohne Schichtplanung (`capacity = 0`, #913) — zählt
   * für den Besetzungsgrad als Platzzahl (#922). */
  targetValue?: number;
  /** The container's own target period (#153) — a fresh assignment
   * defaults to this window; the resize handles (#160) narrow it. */
  targetStartsAt: string;
  targetEndsAt: string;
};

/** One meeple's individual, admin-assigned time block on a Shift (#159). Ein
 * Meeple kann mehrere Blöcke auf derselben Schicht haben (Pausenablösung
 * durch dieselbe Person) — `id` identifiziert die einzelne Buchung, nicht
 * das Paar (shiftId, helperId). */
export type PlanBooking = {
  id: string;
  shiftId: string;
  roleId: string;
  dayId: string;
  /** Meeple- oder (mit `isGuest`) Gast-ID, siehe helper-identity.ts (#698). */
  helperId: string;
  isGuest: boolean;
  /** Zuweisung einer Rolle ohne Schichtplanung (`capacity = 0`): belegt die
   * ganze Verfügbarkeit, blockiert aber nichts und hat keinen Grid-Block. */
  isFiller: boolean;
  displayName: string;
  /** Für Admins sichtbares Profilbild eines Meeples (nie bei Gästen). */
  profilePictureUrl: string | null;
  startsAt: string;
  endsAt: string;
  /** null solange das zugewiesene Meeple die Zuweisung nicht selbst
   * bestätigt hat (#Helferplan-Zuweisungsbestätigung). */
  confirmedAt: string | null;
  /** Rein optische Spaltenposition innerhalb der Rollen-Spaltengruppe, per
   * Drag gesetzt — null lässt sie aus der Buchungsreihenfolge ableiten. */
  slotIndex: number | null;
  /** Aktuell gemeldete Verfügbarkeit der Person an diesem Tag, `null` wenn
   * keine (mehr) vorhanden — Grundlage für die Markierung "außerhalb der
   * Verfügbarkeit" (#684). */
  availabilityStartsAt: string | null;
  availabilityEndsAt: string | null;
};
