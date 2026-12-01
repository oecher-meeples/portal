/* Ohne Prisma: von der Query und der Client-Ansicht (#893) geteilt. */

/** Was einem Titel fehlt (#893). Eine fehlende BGG-ID zählt bewusst nicht —
 * manche Spiele haben keine. */
export type TitleCorrectionIssue = "noEan" | "noImage" | "copyWithoutVersion";

export const TITLE_CORRECTION_ISSUE_LABELS: Record<
  TitleCorrectionIssue,
  string
> = {
  noEan: "Keine EAN",
  noImage: "Kein Bild",
  copyWithoutVersion: "Exemplar ohne Version",
};

export const TITLE_CORRECTION_ISSUES = Object.keys(
  TITLE_CORRECTION_ISSUE_LABELS,
) as TitleCorrectionIssue[];
