"use client";

import { Card } from "@/components/ui/card";
import { CoverMedia } from "@/components/ui/cover-media";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { StatTile, StatValue } from "@/components/ui/stat-tile";
import type { EventLoanSummary } from "@/lib/events/event-loan-stats";

export type StatsTitle = { id: string; title: string; imageUrl: string | null };

/**
 * Auswertung-Tab (#724): drei Kennzahlen nach der 3-Minuten-Regel; die Kachel
 * „Unterschiedliche Spiele" öffnet die Titelliste mit Bild und Name.
 */
export function EventStatsTab({
  summary,
  titles,
}: {
  summary: EventLoanSummary;
  titles: StatsTitle[];
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <StatTile label="Ausleihen gesamt" value={summary.total} />
      <StatTile label="Aktuell ausgeliehen" value={summary.open} />
      <Dialog>
        <DialogTrigger
          render={
            <button
              type="button"
              className="text-left"
              aria-label="Unterschiedliche Spiele anzeigen"
            />
          }
        >
          <Card className="hover:bg-muted/50 block h-full cursor-pointer transition-colors">
            <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
              Unterschiedliche Spiele
            </p>
            <StatValue>{summary.distinctTitles}</StatValue>
          </Card>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unterschiedliche Spiele</DialogTitle>
          </DialogHeader>
          <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto">
            {titles.map((game) => (
              <li key={game.id} className="flex items-center gap-3">
                <CoverMedia
                  imageUrl={game.imageUrl}
                  alt=""
                  aspect="aspect-square"
                  className="size-10 shrink-0 rounded"
                  sizes="40px"
                />
                <span className="text-sm">{game.title}</span>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}
