"use client";

import { useState } from "react";
import { MoreVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cardVariants } from "@/components/ui/card";
import { CoverMedia } from "@/components/ui/cover-media";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  EditBoardGameTitleDialog,
  type EditableBoardGameTitle,
} from "@/components/widgets/board-game/edit-board-game-title-dialog";
import {
  ClubCopyLine,
  PrivateCopyLine,
} from "@/components/feature/admin-bestand/title-correction-copy-line";
import {
  TitleCorrectionTitleInfo,
  type ReportConflicts,
} from "@/components/feature/admin-bestand/title-correction-title-info";
import type { TitleCorrectionEditing } from "@/components/feature/admin-bestand/use-title-correction-editing";
import { getBoardGameTitleForEdit } from "@/lib/ludothek/board-games";
import type { CorrectionRow } from "@/lib/ludothek/title-corrections";
import { cn } from "@/lib/utils/cn";

function TitleMenu({
  row,
  editing,
  onMerge,
}: {
  row: CorrectionRow;
  editing: TitleCorrectionEditing;
  onMerge: () => void;
}) {
  const [titleData, setTitleData] = useState<EditableBoardGameTitle | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  /** Der Titel-Dialog (u. a. Titelbild) braucht alle Stammdaten. */
  async function openTitleDialog() {
    setError(null);
    const data = await getBoardGameTitleForEdit(row.id);
    if (data) setTitleData({ boardGameId: row.id, ...data });
    else setError("Titel konnte nicht geladen werden.");
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="outline" size="icon-sm">
              <MoreVertical className="size-4" />
              <span className="sr-only">Aktionen für {row.title}</span>
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-auto">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Spieltitel</DropdownMenuLabel>
            {!editing.editAll && (
              <DropdownMenuItem onClick={() => editing.toggleRow(row.id)}>
                {editing.isEditingRow(row.id)
                  ? "Bearbeiten beenden"
                  : "Bearbeiten"}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => void openTitleDialog()}>
              Titeldaten & Bild …
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onMerge}>
              Zusammenführen mit …
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {error && <p className="text-destructive text-xs">{error}</p>}
      {titleData && (
        <EditBoardGameTitleDialog
          game={titleData}
          open
          onOpenChange={(open) => {
            if (!open) setTitleData(null);
          }}
        />
      )}
    </>
  );
}

/** Eine Zeile je Titel: Bild | Titelangaben | „…“ | Exemplare (#1010). */
export function TitleCorrectionRow({
  row,
  editing,
  onMerge,
  onConflicts,
}: {
  row: CorrectionRow;
  editing: TitleCorrectionEditing;
  onMerge: () => void;
  onConflicts: ReportConflicts;
}) {
  const editingRow = editing.isEditingRow(row.id);
  const hasCopies = row.copies.length > 0 || row.privateCopies.length > 0;

  return (
    <li
      aria-label={row.title}
      className={cn(
        cardVariants({ size: "flush" }),
        "grid grid-cols-[4.5rem_minmax(0,1fr)_auto] overflow-visible text-sm md:grid-cols-[6rem_minmax(0,1fr)_auto] xl:grid-cols-[8rem_20rem_auto_minmax(0,1fr)]",
      )}
    >
      <div className="flex items-start p-2">
        {row.imageUrl ? (
          <CoverMedia
            imageUrl={row.imageUrl}
            alt={`Cover ${row.title}`}
            aspect="aspect-square"
            fit="contain"
            sizes="128px"
            className="w-full"
          />
        ) : (
          <div className="flex aspect-square w-full items-center justify-center rounded-md bg-amber-500/15 text-center text-xs font-semibold text-amber-700 dark:text-amber-400">
            Bild fehlt
          </div>
        )}
      </div>
      <div className="min-w-0 py-3">
        <TitleCorrectionTitleInfo
          row={row}
          editing={editingRow}
          onConflicts={onConflicts}
        />
      </div>
      <div className="flex flex-col items-center justify-center gap-1 px-2 xl:px-6">
        <TitleMenu row={row} editing={editing} onMerge={onMerge} />
      </div>
      <div className="col-span-full flex min-w-0 flex-col justify-center border-t px-4 py-1 xl:col-span-1 xl:border-t-0">
        {hasCopies ? (
          <ul className="divide-y">
            {row.copies.map((copy) => (
              <ClubCopyLine
                key={copy.id}
                row={row}
                copy={copy}
                editing={editing.isEditingCopy(row.id, copy.id)}
                toggled={editing.isCopyToggled(copy.id)}
                canToggle={!editingRow}
                onToggle={() => editing.toggleCopy(copy.id)}
              />
            ))}
            {row.privateCopies.map((copy) => (
              <PrivateCopyLine key={copy.id} row={row} copy={copy} />
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground py-2">Keine Exemplare</p>
        )}
      </div>
    </li>
  );
}
