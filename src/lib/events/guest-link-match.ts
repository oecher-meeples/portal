/**
 * Hilfen für den Gast-Verknüpfen-Dialog (#821): Anzeigeformat der Meeple-Optionen
 * und die Vorauswahl über den Gast-Namen. Rein, ohne Prisma.
 */

export type LinkableMeeple = {
  id: string;
  displayName: string;
  firstName: string | null;
  lastName: string | null;
};

/** „Vorname Nachname (Anzeigename)“ — ohne Klarnamen nur der Anzeigename. */
export function meepleLinkLabel(meeple: LinkableMeeple): string {
  const fullName = [meeple.firstName, meeple.lastName]
    .filter(Boolean)
    .join(" ");
  return fullName ? `${fullName} (${meeple.displayName})` : meeple.displayName;
}

function words(value: string): string[] {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[().,]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Gast-Name ohne den Anzeige-Zusatz „(Gast)“. */
export function plainGuestName(displayName: string): string {
  return displayName.replace(/\s*\(Gast\)\s*$/, "").trim();
}

/**
 * Optionen, zu denen der Gast-Name passt: jedes Namenswort (auch gekürzt wie
 * „N.“) ist Präfix eines Wortes der Option. Genau ein Treffer = eindeutig.
 */
export function matchGuestToOptions<T extends { label: string }>(
  guestName: string,
  options: T[],
): T[] {
  const tokens = words(plainGuestName(guestName));
  if (tokens.length === 0) return [];
  return options.filter((option) => {
    const optionWords = words(option.label);
    return tokens.every((token) =>
      optionWords.some((word) => word.startsWith(token)),
    );
  });
}
