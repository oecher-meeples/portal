import { prisma, type DbClient } from "@/lib/utils/prisma";

export type EventLoanTarget =
  { gameCopyId: string } | { privateEntryId: string };

/** Wo-Fragment für die offene Zeile eines Exemplars (`returnedAt IS NULL`). */
export function openLoanWhere(target: EventLoanTarget) {
  return "gameCopyId" in target
    ? { gameCopyId: target.gameCopyId, returnedAt: null }
    : { privateEntryId: target.privateEntryId, returnedAt: null };
}

/** Die offene `EventLoan` eines Exemplars (#721) — `null`, wenn es nicht verliehen ist. */
export function getOpenEventLoanFor(
  target: EventLoanTarget,
  tx: DbClient = prisma,
) {
  return tx.eventLoan.findFirst({ where: openLoanWhere(target) });
}

/** GameCopy-Ids mit offener Event-Leihe — Grundlage für „verfügbar" auf Gast-Seite und Filter. */
export async function getOpenEventLoanCopyIds(
  eventId: string,
): Promise<Set<string>> {
  const loans = await prisma.eventLoan.findMany({
    where: { eventId, returnedAt: null, gameCopyId: { not: null } },
    select: { gameCopyId: true },
  });
  return new Set(loans.flatMap((l) => (l.gameCopyId ? [l.gameCopyId] : [])));
}
