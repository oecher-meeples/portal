import type { DbClient } from "@/lib/utils/prisma";

/** Zeitzone der Wochentags-Zählung — identisch zum Backfill in der Migration
 * `20261129100000_loan_counters` (`AT TIME ZONE 'Europe/Berlin'`). */
export const LOAN_WEEKDAY_TIME_ZONE = "Europe/Berlin";

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/** 0 = Sonntag … 6 = Samstag, in `LOAN_WEEKDAY_TIME_ZONE`. */
export function loanWeekday(at: Date): number {
  const name = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: LOAN_WEEKDAY_TIME_ZONE,
  }).format(at);
  return WEEKDAY_INDEX[name];
}

/**
 * Pflegt die Ausleih-Zähler (#602) — einzige Schreibstelle, aufgerufen aus
 * `countLoanOnce()` (`holding-settlement.ts`) nur für `isLoanHolding()`-
 * Aufenthalte (LOAN/HANDOVER an ein Vereinsmitglied). RETURN, RELOCATION und Einheit-Ziele zählen bewusst nicht;
 * private Event-Ausleihen (`private-event-loans.ts`) laufen nicht über
 * `GameHolding` und zählen ebenfalls nicht.
 */
export async function recordLoan(
  tx: DbClient,
  {
    gameCopyId,
    vereinsmitgliedId,
    at,
  }: { gameCopyId: string; vereinsmitgliedId: string; at: Date },
) {
  const copy = await tx.gameCopy.findUnique({
    where: { id: gameCopyId },
    select: {
      boardGame: {
        select: { id: true, loansByWeekday: true, lastLoanedAt: true },
      },
    },
  });
  if (!copy) return;

  const weekdays = [...copy.boardGame.loansByWeekday];
  while (weekdays.length < 7) weekdays.push(0);
  weekdays[loanWeekday(at)] += 1;

  await tx.boardGame.update({
    where: { id: copy.boardGame.id },
    data: {
      loanCount: { increment: 1 },
      // Eine spät bestätigte, ältere Ausleihe überschreibt kein neueres Datum.
      lastLoanedAt:
        copy.boardGame.lastLoanedAt && copy.boardGame.lastLoanedAt > at
          ? copy.boardGame.lastLoanedAt
          : at,
      loansByWeekday: weekdays,
    },
  });
  await tx.member.update({
    where: { id: vereinsmitgliedId },
    data: { loanCount: { increment: 1 } },
  });
}
