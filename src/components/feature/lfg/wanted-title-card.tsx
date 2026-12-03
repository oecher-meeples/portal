"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { StatusPill } from "@/components/ui/status-pill";
import { ZoomableThumbnail } from "@/components/ui/zoomable-thumbnail";
import { SharedInterestMeeplesGrid } from "@/components/widgets/want-to-play/shared-interest-meeples-card";
import { WantToPlayButton } from "@/components/widgets/want-to-play/want-to-play-button";
import {
  CreateLfgDialog,
  type LfgBoardGameOption,
} from "@/components/feature/lfg/create-lfg-dialog";
import type { WantedByOthersItem } from "@/lib/ludothek/wanted-by-others";
import {
  wantedSortValueLabel,
  type WantedSortKey,
} from "@/lib/ludothek/wanted-by-others-params";

/** Karte eines Titels im LFG-Tab „Das möchten andere spielen“ (#929):
 * Cover, Titel mit Link zur Spieledetailseite (neuer Tab), Zähler-Badge,
 * „+“/„−“ und ein Akkordeon mit „Gesuch erstellen“ und den Interessierten. */
export function WantedTitleCard({
  item,
  sort,
  boardGameOptions,
  viewerAddress,
}: {
  item: WantedByOthersItem;
  sort: WantedSortKey;
  boardGameOptions: LfgBoardGameOption[];
  viewerAddress: string | null;
}) {
  const sortValue = wantedSortValueLabel(sort, item);

  return (
    <Card size="sm">
      <Accordion>
        <AccordionItem value="people" className="border-b-0">
          <div className="flex items-center gap-3">
            <ZoomableThumbnail imageUrl={item.imageUrl} title={item.title} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              {sortValue && (
                <span className="text-muted-foreground text-xs">
                  {sortValue}
                </span>
              )}
              <Link
                href={`/ludothek/${item.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-serif text-lg hover:underline"
              >
                <span className="truncate">{item.title}</span>
                <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                <span className="sr-only">(öffnet in neuem Tab)</span>
              </Link>
              <div className="flex flex-wrap items-center gap-2">
                <Badge aria-label={`${item.count} Meeples`}>{item.count}</Badge>
                {item.hasOpenLfg && (
                  <StatusPill label="Offenes Gesuch" tone="info" />
                )}
              </div>
            </div>
            <WantToPlayButton
              compact
              boardGameId={item.boardGameId}
              marked={item.markedByViewer}
            />
            <AccordionTrigger
              className="w-auto shrink-0 py-0"
              aria-label={`Interessierte an ${item.title} anzeigen`}
            />
          </div>
          <AccordionPanel>
            <div className="mt-3 flex flex-col gap-3">
              <div className="flex justify-center">
                <CreateLfgDialog
                  boardGameOptions={boardGameOptions}
                  viewerAddress={viewerAddress}
                  defaultGameTitle={item.title}
                  defaultBoardGameId={item.boardGameId}
                />
              </div>
              <SharedInterestMeeplesGrid meeples={item.meeples} />
            </div>
          </AccordionPanel>
        </AccordionItem>
      </Accordion>
    </Card>
  );
}
