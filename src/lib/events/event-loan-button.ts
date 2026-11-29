export const EVENT_LOAN_BUTTON_LABELS = {
  issue: "Herausgeben",
  return: "Zurücknehmen",
} as const;

export type EventLoanButtonState = {
  eventId: string;
  gameCopyId: string;
  /** Offene Leihe → „Zurücknehmen", sonst „Herausgeben". */
  open: boolean;
};

/**
 * Auf welches Exemplar beziehen sich die Buttons der Detailseite (#725)? Auf
 * das vorausgewählte Vereinsexemplar (QR-Weg) oder auf das einzige
 * Vereinsexemplar des Titels — ohne Vorauswahl bei mehreren gibt es keins.
 */
export function pickEventLoanCopyId(
  copies: { id: string; isPrivate: boolean }[],
  selectedCopyId?: string,
): string | null {
  const club = copies.filter((copy) => !copy.isPrivate);
  if (selectedCopyId) {
    return club.find((copy) => copy.id === selectedCopyId)?.id ?? null;
  }
  return club.length === 1 ? club[0].id : null;
}
