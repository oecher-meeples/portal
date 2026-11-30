import { prisma } from "@/lib/utils/prisma";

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

/**
 * Wert für `Meeple.displayName` aus der Eingabe: ein gesetzter Name bleibt
 * (ohne Eindeutigkeitsprüfung), ein leerer wird durch den Standardwert
 * ersetzt. Existiert der berechnete Name bei einem anderen Meeple, hängt die
 * Mitgliedsnummer in Klammern an („Jan H. (1234)"). Systemkonten ohne
 * `Member` haben keine Namensquelle und fallen auf die Nummer.
 */
export async function resolveDisplayName(
  meepleId: string,
  input: string,
): Promise<{ value: string } | { error: string }> {
  const trimmed = input.trim();
  if (trimmed.length > MAX_DISPLAY_NAME_LENGTH) {
    return {
      error: `Der Spitzname darf höchstens ${MAX_DISPLAY_NAME_LENGTH} Zeichen lang sein.`,
    };
  }
  if (trimmed) return { value: trimmed };

  const meeple = await prisma.meeple.findUniqueOrThrow({
    where: { id: meepleId },
    select: {
      memberNumber: true,
      member: { select: { firstName: true, lastName: true } },
    },
  });
  const base = defaultDisplayName({
    firstName: meeple.member?.firstName,
    lastName: meeple.member?.lastName,
    memberNumber: meeple.memberNumber,
  });
  const taken = await prisma.meeple.findFirst({
    where: { displayName: base, id: { not: meepleId } },
    select: { id: true },
  });
  return { value: taken ? `${base} (${meeple.memberNumber})` : base };
}
