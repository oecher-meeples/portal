import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/utils/prisma";

/** Pro Job bleiben so viele Läufe im Protokoll (#714). */
export const CRON_RUN_LOG_KEEP = 50;

/** Stabile Job-Keys, auch für die Admin-Ansicht. */
export const CRON_JOB_LABELS = {
  "year-turn": "Jahreswechsel",
  "instagram-queue": "Tages-Sammeljob (Instagram, Newsletter, Aufräumen)",
  "market-digest": "Flohmarkt-Digest",
  "private-collection-import": "Import privater Sammlungen",
} as const;

export type CronJobName = keyof typeof CRON_JOB_LABELS;

/**
 * Führt einen Cron-Lauf aus und protokolliert ihn (#714): bei Erfolg die
 * Zusammenfassung, bei einer Exception den Fehlertext (der Fehler wird
 * weitergeworfen). Ein Fehler beim Schreiben des Protokolls bricht den Job
 * nie ab.
 *
 *   return NextResponse.json(await withCronRunLog("year-turn", runYearTurnCron));
 */
export async function withCronRunLog<T extends object>(
  jobName: CronJobName,
  run: () => Promise<T>,
): Promise<T> {
  let summary: T;
  try {
    summary = await run();
  } catch (error) {
    await writeCronRunLog(jobName, {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
  await writeCronRunLog(jobName, {
    summary: JSON.parse(JSON.stringify(summary)) as Prisma.InputJsonValue,
  });
  return summary;
}

async function writeCronRunLog(
  jobName: CronJobName,
  result: { summary?: Prisma.InputJsonValue; error?: string },
) {
  try {
    await prisma.cronRunLog.create({ data: { jobName, ...result } });
    const stale = await prisma.cronRunLog.findMany({
      where: { jobName },
      orderBy: { runAt: "desc" },
      skip: CRON_RUN_LOG_KEEP,
      select: { id: true },
    });
    if (stale.length > 0) {
      await prisma.cronRunLog.deleteMany({
        where: { id: { in: stale.map((row) => row.id) } },
      });
    }
  } catch (error) {
    console.error(`[cron-run-log] ${jobName}:`, error);
  }
}

/** Letzte Läufe je Job, neueste zuerst (Admin-Ansicht). */
export async function loadRecentCronRuns(perJob = 5) {
  const groups = await Promise.all(
    (Object.keys(CRON_JOB_LABELS) as CronJobName[]).map(async (jobName) => ({
      jobName,
      runs: await prisma.cronRunLog.findMany({
        where: { jobName },
        orderBy: { runAt: "desc" },
        take: perJob,
      }),
    })),
  );
  return groups;
}
