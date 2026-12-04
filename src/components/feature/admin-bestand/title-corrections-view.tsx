"use client";

import { useState } from "react";
import { Check, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeading } from "@/components/ui/page-heading";
import { PillToggle } from "@/components/ui/pill-toggle";
import { SearchInput } from "@/components/ui/search-input";
import { useInfiniteScroll } from "@/components/ui/use-infinite-scroll";
import { MergeBoardGameDialog } from "@/components/widgets/board-game/merge-board-game-dialog";
import { EanSerialScanDialog } from "@/components/feature/admin-bestand/ean-serial-scan-dialog";
import { KorrekturenExportButton } from "@/components/feature/admin-bestand/korrekturen-export-button";
import {
  TitleCollisionDialog,
  type TitleCollision,
} from "@/components/feature/admin-bestand/title-collision-dialog";
import { TitleCorrectionRow } from "@/components/feature/admin-bestand/title-correction-row";
import { useTitleCorrectionEditing } from "@/components/feature/admin-bestand/use-title-correction-editing";
import {
  CORRECTION_MODE_LABELS,
  CORRECTION_SOURCE_LABELS,
  type CorrectionMode,
  type CorrectionSource,
} from "@/lib/ludothek/title-correction-filters";
import type { CorrectionRow } from "@/lib/ludothek/title-corrections";

const SOURCES = Object.keys(CORRECTION_SOURCE_LABELS) as CorrectionSource[];
const MODE_OPTIONS = (
  Object.keys(CORRECTION_MODE_LABELS) as CorrectionMode[]
).map((value) => ({ value, label: CORRECTION_MODE_LABELS[value] }));
const PAGE_SIZE = 30;

/**
 * Arbeitsfläche „Korrekturen“ (Epic #1009): fehlende Angaben je Titel und
 * Exemplar direkt nachpflegen; Änderungen speichern beim Verlassen des Feldes.
 */
export function TitleCorrectionsView({ rows }: { rows: CorrectionRow[] }) {
  const editing = useTitleCorrectionEditing(rows);
  const { filter, visible } = editing;
  const [mergeTitle, setMergeTitle] = useState<CorrectionRow | null>(null);
  const [collisions, setCollisions] = useState<TitleCollision[]>([]);
  const { visibleItems, sentinelRef } = useInfiniteScroll(visible, {
    initialCount: PAGE_SIZE,
    step: PAGE_SIZE,
  });

  function toggleSource(source: CorrectionSource) {
    editing.changeFilter({
      sources: filter.sources.includes(source)
        ? filter.sources.filter((entry) => entry !== source)
        : [...filter.sources, source],
    });
  }

  return (
    <PageContainer variant="wide" className="gap-4">
      <PageHeading
        eyebrow="Bestandsverwaltung"
        title="Korrekturen"
        description="Fehlende Angaben zu Titeln und Vereinsexemplaren direkt nachpflegen. Änderungen werden beim Verlassen des Feldes gespeichert."
        action={
          <div className="flex flex-wrap gap-2">
            <KorrekturenExportButton />
            <EanSerialScanDialog />
            <Button onClick={editing.toggleAll}>
              {editing.editAll ? (
                <Check className="size-4" />
              ) : (
                <Pencil className="size-4" />
              )}
              {editing.editAll ? "Fertig" : "Bearbeiten"}
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          value={filter.search}
          onChange={(search) => editing.changeFilter({ search })}
          placeholder="Titel suchen …"
          className="w-full max-w-sm"
        />
        <div
          role="group"
          aria-label="Nach Bestand filtern"
          className="flex flex-wrap gap-2"
        >
          {SOURCES.map((source) => {
            const active = filter.sources.includes(source);
            return (
              <Button
                key={source}
                size="sm"
                variant={active ? "default" : "outline"}
                aria-pressed={active}
                onClick={() => toggleSource(source)}
              >
                {active ? (
                  <Check className="size-4" />
                ) : (
                  <Plus className="size-4" />
                )}
                {CORRECTION_SOURCE_LABELS[source]}
              </Button>
            );
          })}
        </div>
      </div>
      <PillToggle
        ariaLabel="Nach Vollständigkeit filtern"
        options={MODE_OPTIONS}
        value={filter.mode}
        onChange={(mode) => editing.changeFilter({ mode })}
        overflow="dropdown"
      />

      <p aria-live="polite" className="text-muted-foreground text-sm">
        {visible.length} von {rows.length} Titeln
      </p>
      {visible.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {filter.sources.length === 0
            ? "Kein Bestandsfilter aktiv. Wähle mindestens einen neben der Suche."
            : "Kein Treffer für Suche und Filter."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visibleItems.map((row) => (
            <TitleCorrectionRow
              key={row.id}
              row={row}
              editing={editing}
              onMerge={() => setMergeTitle(row)}
              onConflicts={(boardGameId, conflicts) =>
                setCollisions(
                  conflicts.map((conflict) => ({ boardGameId, conflict })),
                )
              }
            />
          ))}
        </ul>
      )}
      <div ref={sentinelRef} aria-hidden />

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
      {collisions[0] && (
        <TitleCollisionDialog
          key={collisions[0].conflict.value}
          collision={collisions[0]}
          // Nach dem Zusammenführen kann der Titel weg sein: Rest verwerfen.
          onClose={(merged) =>
            setCollisions((queue) => (merged ? [] : queue.slice(1)))
          }
        />
      )}
    </PageContainer>
  );
}
