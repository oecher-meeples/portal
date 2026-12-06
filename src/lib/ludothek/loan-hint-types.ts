import type { OpenCheckReport } from "@/lib/ludothek/open-check-reports";

export type { OpenCheckReport };

/** Was beim Ausleihen und Ausgeben zu einem Exemplar zu beachten ist (#1075). */
export type LoanHint = {
  title: string;
  inventoryNumber: number | null;
  /** „App erforderlich“; `message` ist der gepflegte Ausleih-Text der
   * Titel-Markierung. */
  appRequired: { message: string | null } | null;
  reports: OpenCheckReport[];
};

export function hasLoanHint(hint: LoanHint): boolean {
  return hint.appRequired !== null || hint.reports.length > 0;
}
