import { prisma } from "@/lib/utils/prisma";

const RETENTION_YEARS = 1;

/**
 * Retention der Roh-Aufenthalte (#602): abgeschlossene `GameHolding`-Zeilen,
 * die vor mehr als einem Jahr endeten, werden gelöscht. Offene Aufenthalte
 * (`endedAt = null`) bleiben immer. Die Ausleih-Statistik hängt an den
 * Zählern (`BoardGame.loanCount` …) und ist davon unberührt.
 */
export async function deleteOldClosedHoldings(
  now: Date = new Date(),
): Promise<{ deleted: number }> {
  const cutoff = new Date(now);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - RETENTION_YEARS);

  const result = await prisma.gameHolding.deleteMany({
    where: { endedAt: { not: null, lt: cutoff } },
  });
  return { deleted: result.count };
}
