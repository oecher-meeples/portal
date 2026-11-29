import { prisma } from "@/lib/utils/prisma";
import { formatPrivateInventoryNumber } from "@/lib/ludothek/private-inventory-number";
import {
  averageReturnDurationMs,
  loanDurationMs,
  predictReturnAt,
} from "@/lib/events/event-loan-stats";

/** Abgeschlossene Dauern je Titel über alle Events (#723) — Grundlage der Vorhersage. */
export async function loadReturnDurationsByTitle(
  boardGameIds: string[],
): Promise<Map<string, number[]>> {
  const byTitle = new Map<string, number[]>();
  if (boardGameIds.length === 0) return byTitle;
  const closed = await prisma.eventLoan.findMany({
    where: { boardGameId: { in: boardGameIds }, returnedAt: { not: null } },
    select: { boardGameId: true, issuedAt: true, returnedAt: true },
  });
  for (const loan of closed) {
    const duration = loanDurationMs(loan);
    if (duration === null) continue;
    byTitle.set(loan.boardGameId, [
      ...(byTitle.get(loan.boardGameId) ?? []),
      duration,
    ]);
  }
  return byTitle;
}

/** Alle Event-Leihen eines Events inkl. Titel, Exemplar-Kennung und Ausführenden (#723/#724). */
export async function loadEventLoansForEvent(eventId: string) {
  const loans = await prisma.eventLoan.findMany({
    where: { eventId },
    orderBy: { issuedAt: "desc" },
    select: {
      id: true,
      boardGameId: true,
      issuedAt: true,
      returnedAt: true,
      boardGame: { select: { title: true, imageUrl: true } },
      gameCopy: { select: { inventoryNumber: true } },
      privateEntry: {
        select: {
          privateInventoryNumber: true,
          meeple: { select: { displayName: true } },
        },
      },
      issuedBy: { select: { displayName: true } },
      returnedBy: { select: { displayName: true } },
    },
  });
  return loans.map((loan) => ({
    id: loan.id,
    boardGameId: loan.boardGameId,
    title: loan.boardGame.title,
    imageUrl: loan.boardGame.imageUrl,
    issuedAt: loan.issuedAt,
    returnedAt: loan.returnedAt,
    issuedByName: loan.issuedBy.displayName,
    returnedByName: loan.returnedBy?.displayName ?? null,
    copyLabel: loan.privateEntry
      ? `${loan.privateEntry.meeple.displayName} · ${formatPrivateInventoryNumber(loan.privateEntry.privateInventoryNumber)}`
      : loan.gameCopy?.inventoryNumber
        ? `Verein #${loan.gameCopy.inventoryNumber}`
        : null,
  }));
}

export type EventLoanRow = Awaited<
  ReturnType<typeof loadEventLoansForEvent>
>[number];

/** Voraussichtliche Rückkehr je offener Leihe (`loanId` → Zeitpunkt, `null` ohne Vorhersage). */
export async function predictOpenLoanReturns(
  openLoans: { id: string; boardGameId: string; issuedAt: Date }[],
): Promise<Map<string, Date | null>> {
  const durations = await loadReturnDurationsByTitle([
    ...new Set(openLoans.map((loan) => loan.boardGameId)),
  ]);
  return new Map(
    openLoans.map((loan) => [
      loan.id,
      predictReturnAt(
        loan.issuedAt,
        averageReturnDurationMs(durations.get(loan.boardGameId) ?? []),
      ),
    ]),
  );
}
