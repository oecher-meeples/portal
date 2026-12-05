import { notFound } from "next/navigation";
import { findCopiesIncluding } from "@/lib/ludothek/copy-expansion-read";
import { getCurrentMeeple } from "@/lib/members/meeples";
import {
  findSharedInterestMeeples,
  findCatalogTitle,
} from "@/lib/ludothek/shared-interest-meeples";
import { CatalogTitleView } from "@/components/feature/ludothek/catalog-title-view";
import { WantToPlayButton } from "@/components/widgets/want-to-play/want-to-play-button";

/**
 * Detailseite eines Katalogtitels ohne Exemplar (#637): nur für interne
 * Betrachter und nur, solange der Titel Want-to-Play-Einträge hat oder in
 * einer Basisspiel-Schachtel liegt (#1068) — sonst 404.
 */
export async function renderCatalogTitle(slug: string, internal: boolean) {
  if (!internal) notFound();
  const title = await findCatalogTitle(slug);
  if (!title) notFound();

  const [wantToPlay, currentMeeple, includedIn] = await Promise.all([
    findSharedInterestMeeples(title.id, "wantToPlay"),
    getCurrentMeeple(),
    findCopiesIncluding(title.id),
  ]);
  const marked = wantToPlay.some(
    (meeple) => meeple.meepleId === currentMeeple?.id,
  );
  return (
    <CatalogTitleView
      {...title}
      includedIn={includedIn}
      wantToPlay={wantToPlay}
      wantToPlayAction={
        currentMeeple ? (
          <WantToPlayButton boardGameId={title.id} marked={marked} />
        ) : undefined
      }
    />
  );
}
