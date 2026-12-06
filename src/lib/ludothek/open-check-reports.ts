import type { GameCopyCheckResultKey } from "@/lib/ludothek/game-issue";

export type OpenCheckReport = {
  checkedAt: Date;
  result: GameCopyCheckResultKey;
  note: string | null;
  fullyChecked: boolean;
};

/** Felder einer Kontrolle, die die Regel braucht — neueste zuerst. */
export const CHECK_REPORT_QUERY = {
  orderBy: { checkedAt: "desc" },
  select: { checkedAt: true, result: true, note: true, fullyChecked: true },
} as const;

/**
 * Offene Meldungen (#1075): alles seit der letzten vollständigen Kontrolle,
 * diese eingeschlossen. Ihre Bemerkung fasst die älteren zusammen, die damit
 * wegfallen. Eine Kontrolle ohne Bemerkung und ohne Mangel meldet nichts.
 */
export function openCheckReports(
  newestFirst: OpenCheckReport[],
): OpenCheckReport[] {
  const lastFull = newestFirst.findIndex((check) => check.fullyChecked);
  return newestFirst
    .slice(0, lastFull === -1 ? undefined : lastFull + 1)
    .filter((check) => check.note || check.result !== "COMPLETE");
}
