/** Prisma-freie Namensregeln — von Client-Komponenten importierbar. */

export const MAX_DISPLAY_NAME_LENGTH = 60;

/**
 * Standard-Spitzname, wenn das Feld geleert wird (#617): „Vorname N." bei
 * beiden Namensteilen, sonst der vorhandene Teil, sonst die Mitgliedsnummer.
 * Einmalig berechnet, kein Mitziehen bei späteren Namensänderungen.
 */
export function defaultDisplayName({
  firstName,
  lastName,
  memberNumber,
}: {
  firstName?: string | null;
  lastName?: string | null;
  memberNumber: number;
}): string {
  const first = firstName?.trim() ?? "";
  const last = lastName?.trim() ?? "";
  if (first && last) return `${first} ${last.charAt(0).toUpperCase()}.`;
  return first || last || String(memberNumber);
}
