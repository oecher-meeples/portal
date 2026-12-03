import { redirect } from "next/navigation";

/** #802: Die Auswertung der Seitenaufrufe ist Teil von „Statistiken“. Alte
 * Lesezeichen mit `?tage=` landen im gleichen Zeitfenster. */
export default async function AdminAnalyticsRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ tage?: string }>;
}) {
  const { tage } = await searchParams;
  const query = tage ? `?tage=${encodeURIComponent(tage)}` : "";
  redirect(`/statistiken${query}#seitenaufrufe`);
}
