import { prisma } from "@/lib/utils/prisma";
import { formatPrivateInventoryNumber } from "@/lib/ludothek/private-inventory-number";
import {
  averageReturnDurationMs,
  buildScanLog,
  isCorrectionLoan,
  loanDurationMs,
  predictReturnAt,
  summarizeEventLoans,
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

/** Daten des Info-Tabs (#723): offene Leihen mit Vorhersage + Scan-Log mit Titeln. */
export async function loadEventInfo(eventId: string) {
  const loans = await loadEventLoansForEvent(eventId);
  const open = loans.filter((loan) => loan.returnedAt === null);
  const predictions = await predictOpenLoanReturns(open);
  const byId = new Map(loans.map((loan) => [loan.id, loan]));

  return {
    openLoans: open
      .map((loan) => ({
        id: loan.id,
        title: loan.title,
        imageUrl: loan.imageUrl,
        copyLabel: loan.copyLabel,
        issuedAt: loan.issuedAt,
        predictedReturnAt: predictions.get(loan.id) ?? null,
      }))
      .sort((a, b) => a.issuedAt.getTime() - b.issuedAt.getTime()),
    scanLog: buildScanLog(loans).map((entry) => ({
      id: `${entry.loanId}-${entry.direction}`,
      title: byId.get(entry.loanId)?.title ?? "",
      at: entry.at,
      direction: entry.direction,
      meepleName: entry.meepleName,
      correction: entry.correction,
    })),
  };
}

/** Kennzahlen des Auswertung-Tabs (#724) samt Titelliste für „Unterschiedliche Spiele". */
export async function loadEventStats(eventId: string) {
  const loans = await loadEventLoansForEvent(eventId);
  const summary = summarizeEventLoans(loans);
  const titles = new Map<
    string,
    { id: string; title: string; imageUrl: string | null }
  >();
  for (const loan of loans) {
    if (isCorrectionLoan(loan)) continue;
    titles.set(loan.boardGameId, {
      id: loan.boardGameId,
      title: loan.title,
      imageUrl: loan.imageUrl,
    });
  }
  return {
    summary,
    titles: [...titles.values()].sort((a, b) =>
      a.title.localeCompare(b.title, "de"),
    ),
  };
}

/** Früheste vorhergesagte Rückkehr unter den offen verliehenen Exemplaren (#722) — `null` ohne Vorhersage. */
export async function findNextReturnAt(
  eventId: string,
  gameCopyIds: string[],
): Promise<Date | null> {
  const open = await prisma.eventLoan.findMany({
    where: { eventId, returnedAt: null, gameCopyId: { in: gameCopyIds } },
    select: { id: true, boardGameId: true, issuedAt: true },
  });
  const predictions = await predictOpenLoanReturns(open);
  const times = [...predictions.values()].flatMap((at) => (at ? [at] : []));
  return times.length > 0
    ? new Date(Math.min(...times.map((at) => at.getTime())))
    : null;
}
