"use client";

import { useState } from "react";
import { MoreVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cardVariants } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeading } from "@/components/ui/page-heading";
import { PillToggle } from "@/components/ui/pill-toggle";
import { SearchInput } from "@/components/ui/search-input";
import { StatusPill } from "@/components/ui/status-pill";
import { ZoomableThumbnail } from "@/components/ui/zoomable-thumbnail";
import { GamePageLinkButton } from "@/components/entities/game-page-link-button";
import { MergeBoardGameDialog } from "@/components/widgets/board-game/merge-board-game-dialog";
import {
  TITLE_CORRECTION_ISSUE_LABELS,
  TITLE_CORRECTION_ISSUES,
  type TitleCorrectionIssue,
} from "@/lib/ludothek/title-correction-issues";
import type { TitleCorrectionRow } from "@/lib/ludothek/title-corrections";
import { cn } from "@/lib/utils/cn";

const ISSUE_OPTIONS = TITLE_CORRECTION_ISSUES.map((value) => ({
  value,
  label: TITLE_CORRECTION_ISSUE_LABELS[value],
}));

function matchesSearch(row: TitleCorrectionRow, term: string) {
  return [row.title, row.secondaryTitle].some((name) =>
    name?.toLowerCase().includes(term),
  );
}

/** Unvollständig gepflegte Titel (#893): durchsuchbar, nach dem Fehlenden
 * filterbar, je Eintrag „Zusammenführen mit …“ gegen Dubletten. */
export function TitleCorrectionsView({ rows }: { rows: TitleCorrectionRow[] }) {
  const [search, setSearch] = useState("");
  const [issue, setIssue] = useState<TitleCorrectionIssue | null>(null);
  const [mergeTitle, setMergeTitle] = useState<TitleCorrectionRow | null>(null);

  const term = search.trim().toLowerCase();
  const visible = rows.filter(
    (row) =>
      (!term || matchesSearch(row, term)) &&
      (!issue || row.issues.includes(issue)),
  );

  return (
    <PageContainer className="gap-4">
      <PageHeading
        eyebrow="Bestandsverwaltung"
        title="Korrekturen"
        description="Titel im Vereinsbestand ohne EAN, ohne Bild oder mit Exemplaren ohne Version. Dubletten lassen sich hier direkt zusammenführen."
      />

      {rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Alle Titel sind vollständig gepflegt.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Titel suchen …"
              className="w-full max-w-sm"
            />
            <PillToggle
              ariaLabel="Nach fehlenden Angaben filtern"
              options={ISSUE_OPTIONS}
              value={issue}
              // Erneutes Antippen wählt ab: ohne Filter erscheinen alle.
              onChange={(next) => setIssue(next === issue ? null : next)}
            />
          </div>
          <p className="text-muted-foreground text-sm">
            {visible.length} von {rows.length} Titeln
          </p>
          {visible.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Kein Treffer für Suche und Filter.
            </p>
          ) : (
            <ul className={cn(cardVariants({ size: "flush" }), "divide-y")}>
              {visible.map((row) => (
                <li
                  key={row.id}
                  className="flex items-center justify-between gap-3 p-4 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <ZoomableThumbnail
                      imageUrl={row.imageUrl}
                      title={row.title}
                    />
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{row.title}</span>
                        {row.secondaryTitle && (
                          <span className="text-muted-foreground">
                            {row.secondaryTitle}
                          </span>
                        )}
                        <GamePageLinkButton
                          boardGameSlug={row.slug}
                          gameTitle={row.title}
                        />
                      </span>
                      <span className="flex flex-wrap gap-1.5">
                        {row.issues.map((missing) => (
                          <StatusPill
                            key={missing}
                            label={TITLE_CORRECTION_ISSUE_LABELS[missing]}
                            tone="warning"
                          />
                        ))}
                      </span>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button variant="outline" size="icon-sm">
                          <MoreVertical className="size-4" />
                          <span className="sr-only">
                            Aktionen für {row.title}
                          </span>
                        </Button>
                      }
                    />
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setMergeTitle(row)}>
                        Zusammenführen mit …
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {/* Außerhalb des Menüs, siehe Tippsuche-Hinweis in `GameActionsMenu`. */}
      {mergeTitle && (
        <MergeBoardGameDialog
          key={mergeTitle.id}
          boardGameId={mergeTitle.id}
          boardGameTitle={mergeTitle.title}
          open
          onOpenChange={(open) => !open && setMergeTitle(null)}
        />
      )}
    </PageContainer>
  );
}
