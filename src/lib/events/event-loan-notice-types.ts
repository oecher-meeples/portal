export type EventLoanDirection = "issue" | "return";

export type EventLoanCompleteness = {
  /** Seit der letzten Ausleihe nicht kontrolliert. */
  checkPending: boolean;
  lastCheck: {
    resultLabel: string;
    checkedAt: Date;
  } | null;
  remark: string | null;
};

/** Was vor der Buchung eines gescannten Exemplars angezeigt wird (#1037). */
export type EventLoanNotice = {
  title: string;
  /** „App erforderlich“ — nur beim Herausgeben. `message` ist der gepflegte
   * Ausleih-Text der Titel-Markierung. */
  appRequired: { message: string | null } | null;
  completeness: EventLoanCompleteness | null;
};

export function hasEventLoanWarning(notice: EventLoanNotice): boolean {
  return notice.appRequired !== null || notice.completeness !== null;
}
