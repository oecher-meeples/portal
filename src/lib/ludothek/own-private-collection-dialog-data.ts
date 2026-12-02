import { findUpcomingEventsVisibleToMembers } from "@/lib/events/upcoming";
import {
  getOwnPrivateCollection,
  type OwnPrivateCollectionEntry,
} from "@/lib/ludothek/private-collection";
import {
  listOwnPrivateLoanOffers,
  type OwnPrivateLoanOffer,
} from "@/lib/ludothek/private-event-loans";

export type OwnPrivateCollectionDialogData = {
  entries: OwnPrivateCollectionEntry[];
  /** Nächstes kommendes Event — einziger Freigabe-Kontext (#122). */
  nextEvent: { id: string; title: string } | null;
  /** Eigene Freigaben für `nextEvent`. */
  ownOffers: OwnPrivateLoanOffer[];
};

/**
 * Alles, was der `PrivateCollectionDialog` braucht (#927): eigene private
 * Spiele, das nächste Event und die eigenen Leihangebote dafür. Einziger
 * Ladeweg — Profilkarte „Meine privaten Spiele“ und Dashboard-Card „Meine
 * Spiele“ nutzen ihn gemeinsam. Nur für das eigene Meeple aufrufen.
 */
export async function loadOwnPrivateCollectionDialogData(
  meepleId: string,
): Promise<OwnPrivateCollectionDialogData> {
  const upcomingEvents = await findUpcomingEventsVisibleToMembers({
    id: true,
    title: true,
  });
  const nextEvent = upcomingEvents[0] ?? null;
  const [entries, ownOffers] = await Promise.all([
    getOwnPrivateCollection(meepleId),
    nextEvent ? listOwnPrivateLoanOffers(meepleId, nextEvent.id) : [],
  ]);
  return { entries, nextEvent, ownOffers };
}

/** Zahlen der Dashboard-Card „Meine Spiele“: importierte Spiele und davon
 * „for trade“ (unabhängig von der Freigabe, #927). */
export function summarisePrivateCollection(
  entries: Pick<OwnPrivateCollectionEntry, "forTrade">[],
): { importedCount: number; forTradeCount: number } {
  return {
    importedCount: entries.length,
    forTradeCount: entries.filter((entry) => entry.forTrade).length,
  };
}
