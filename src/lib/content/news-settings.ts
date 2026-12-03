import { prisma } from "@/lib/utils/prisma";
import { UPCOMING_PREVIEW_COUNT } from "@/lib/content/news-time-filter";

const SINGLETON_ID = "singleton";

/** Admin-gepflegte Anzahl der Termine in „Nächste Termine“ der Ansicht „Alle“
 * auf /news (#979) — legt die Singleton-Zeile beim ersten Lesen mit dem
 * Schema-Default (3) an. */
export async function getNewsUpcomingCount(): Promise<number> {
  const settings = await prisma.siteSettings.upsert({
    where: { id: SINGLETON_ID },
    update: {},
    create: { id: SINGLETON_ID },
  });
  return settings.newsUpcomingCount ?? UPCOMING_PREVIEW_COUNT;
}

export async function setNewsUpcomingCount(count: number): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { id: SINGLETON_ID },
    update: { newsUpcomingCount: count },
    create: { id: SINGLETON_ID, newsUpcomingCount: count },
  });
}
