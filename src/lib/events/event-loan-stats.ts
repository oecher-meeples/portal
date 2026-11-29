/**
 * Grenze der 3-Minuten-Regel (#722/#723/#724): kürzere Ausleihen sind
 * Korrekturbuchungen, genau diese Dauer ist ein Erfassungsfehler.
 */
export const EVENT_LOAN_CORRECTION_THRESHOLD_MS = 3 * 60_000;

export type LoanDurationClass = "correction" | "recording-error" | "regular";

/** 3-Minuten-Regel: < 3 min Korrekturbuchung, genau 3 min Erfassungsfehler. */
export function classifyLoanDuration(ms: number): LoanDurationClass {
  if (ms < EVENT_LOAN_CORRECTION_THRESHOLD_MS) return "correction";
  if (ms === EVENT_LOAN_CORRECTION_THRESHOLD_MS) return "recording-error";
  return "regular";
}

type LoanTimes = { issuedAt: Date; returnedAt: Date | null };

export function loanDurationMs(loan: LoanTimes): number | null {
  return loan.returnedAt
    ? loan.returnedAt.getTime() - loan.issuedAt.getTime()
    : null;
}

/** Korrekturbuchung = abgeschlossene Leihe unter 3 Minuten. */
export function isCorrectionLoan(loan: LoanTimes): boolean {
  const duration = loanDurationMs(loan);
  return duration !== null && classifyLoanDuration(duration) === "correction";
}

/**
 * Mittelwert der regulären Dauern (> 3 min) — erst ab zwei Vorgängern, sonst
 * `null` (keine Vorhersage, #723).
 */
export function averageReturnDurationMs(durationsMs: number[]): number | null {
  const regular = durationsMs.filter(
    (ms) => classifyLoanDuration(ms) === "regular",
  );
  if (regular.length < 2) return null;
  return regular.reduce((sum, ms) => sum + ms, 0) / regular.length;
}

export function predictReturnAt(issuedAt: Date, averageMs: number | null) {
  return averageMs === null ? null : new Date(issuedAt.getTime() + averageMs);
}

export type EventLoanSummary = {
  total: number;
  open: number;
  distinctTitles: number;
};

/** Kennzahlen (#724): Korrekturbuchungen zählen nicht, Erfassungsfehler schon. */
export function summarizeEventLoans(
  loans: (LoanTimes & { boardGameId: string })[],
): EventLoanSummary {
  const counted = loans.filter((loan) => !isCorrectionLoan(loan));
  return {
    total: counted.length,
    open: counted.filter((loan) => loan.returnedAt === null).length,
    distinctTitles: new Set(counted.map((loan) => loan.boardGameId)).size,
  };
}

export type ScanLogLoan = LoanTimes & {
  id: string;
  boardGameId: string;
  issuedByName: string;
  returnedByName: string | null;
};

export type ScanLogEntry = {
  loanId: string;
  boardGameId: string;
  at: Date;
  direction: "out" | "in";
  meepleName: string;
  correction: boolean;
};

/** Scan-Log (#723): zwei Einträge je abgeschlossener Leihe, neueste zuerst. */
export function buildScanLog(loans: ScanLogLoan[]): ScanLogEntry[] {
  const entries: ScanLogEntry[] = [];
  for (const loan of loans) {
    const correction = isCorrectionLoan(loan);
    entries.push({
      loanId: loan.id,
      boardGameId: loan.boardGameId,
      at: loan.issuedAt,
      direction: "out",
      meepleName: loan.issuedByName,
      correction,
    });
    if (loan.returnedAt) {
      entries.push({
        loanId: loan.id,
        boardGameId: loan.boardGameId,
        at: loan.returnedAt,
        direction: "in",
        meepleName: loan.returnedByName ?? loan.issuedByName,
        correction,
      });
    }
  }
  return entries.sort((a, b) => b.at.getTime() - a.at.getTime());
}
