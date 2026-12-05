"use client";

import { useState } from "react";
import { MoreVertical } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useIsMobile } from "@/components/ui/use-media-query";
import {
  AUFENTHALT_ACTIONS,
  COPY_ACTION_DESCRIPTIONS,
  VERWALTUNG_ACTIONS,
  copyActionLabel,
  isCopyActionAvailable,
  type CopyActionKey,
} from "@/lib/ludothek/copy-actions";
import { AddGameCopyDialog } from "@/components/widgets/board-game/add-game-copy-dialog";
import { CopyActionDialog } from "@/components/widgets/game-holding/copy-action-dialog";
import { CopyPickerDialog } from "@/components/widgets/game-holding/copy-picker-dialog";
import { useCopyActionData } from "@/components/widgets/game-holding/use-copy-action-data";

/**
 * Das eine ⋮-Menü für Exemplar-Aktionen (#121/#122, #849). Aufrufer
 * übergeben nur die Exemplar-Ids: eine Id, wenn ein Exemplar der Auslöser
 * ist, alle Ids eines Titels, wenn es ein Spiel ist. Rechte und Zustand lädt
 * das Menü beim Öffnen selbst.
 *
 * Ein Eintrag erscheint nur, wenn er für mindestens ein Exemplar Sinn ergibt
 * (`isCopyActionAvailable`). Passen mehrere, fragt erst der
 * `CopyPickerDialog`; der Dialog der Aktion nennt dann das Exemplar.
 */
export function GameActionsMenu({
  copyIds,
  boardGameId,
  boardGameTitle,
  titleActions = [],
}: {
  copyIds: string[];
  boardGameId: string;
  boardGameTitle: string;
  /** Aktionen am Titel statt am Exemplar (z. B. „Zusammenführen mit …“,
   * #892) — nur mit `games:manage` sichtbar. Den Dialog rendert der Aufrufer
   * außerhalb des Menüs (siehe Tippsuche-Hinweis unten). */
  titleActions?: {
    label: string;
    onSelect: () => void;
    /** Notfall-Aktion (#796): rot hervorgehoben. */
    destructive?: boolean;
  }[];
}) {
  const { data, reload } = useCopyActionData(copyIds);
  const isMobile = useIsMobile();
  const [pendingPick, setPendingPick] = useState<CopyActionKey | null>(null);
  const [chosen, setChosen] = useState<{
    action: CopyActionKey;
    copyId: string;
  } | null>(null);
  const [addCopyOpen, setAddCopyOpen] = useState(false);

  const copies = data?.copies ?? [];
  const canManageGames = data?.context.canManageGames ?? false;

  function eligibleCopies(action: CopyActionKey) {
    if (!data) return [];
    return copies.filter((copy) =>
      isCopyActionAvailable(action, copy, data.context),
    );
  }

  /** Bei mehreren passenden Exemplaren erst die Exemplar-Auswahl, sonst
   * direkt der Dialog für das eine Exemplar. */
  function startAction(action: CopyActionKey) {
    const eligible = eligibleCopies(action);
    if (eligible.length > 1) {
      setPendingPick(action);
      return;
    }
    setChosen({ action, copyId: eligible[0].id });
  }

  function renderItem(action: CopyActionKey) {
    const label = copyActionLabel(action, eligibleCopies(action)[0]);
    const description = COPY_ACTION_DESCRIPTIONS[action];
    const item = (
      <DropdownMenuItem
        key={action}
        onClick={() => startAction(action)}
        variant={action === "delete" ? "destructive" : undefined}
        className="flex-col items-start gap-0"
      >
        {label}
        {isMobile && (
          <span className="text-muted-foreground text-xs whitespace-normal">
            {description}
          </span>
        )}
      </DropdownMenuItem>
    );
    return isMobile ? (
      item
    ) : (
      <Tooltip key={action} content={description} side="left">
        {item}
      </Tooltip>
    );
  }

  const aufenthaltItems = AUFENTHALT_ACTIONS.filter(
    (key) => eligibleCopies(key).length > 0,
  );
  const verwaltungItems = VERWALTUNG_ACTIONS.filter(
    (key) => eligibleCopies(key).length > 0,
  );
  const chosenCopy = chosen
    ? copies.find((c) => c.id === chosen.copyId)
    : undefined;

  return (
    <>
      <DropdownMenu
        onOpenChange={(open) => {
          if (open) void reload();
        }}
      >
        <DropdownMenuTrigger
          render={
            <Button variant="outline" size="icon-sm">
              <MoreVertical className="size-4" />
              <span className="sr-only">Aktionen</span>
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-auto max-w-72 min-w-48">
          {/* Nur Einträge, keine eingebetteten Dialoge: das Menü fängt für
              seine Tippsuche Buchstaben-Tasten ab, auch aus per Portal
              gerenderten Kind-Dialogen — deren Textfelder wären sonst nicht
              beschreibbar. Die Dialoge stehen unten außerhalb des Menüs. */}
          {!data && (
            <p className="text-muted-foreground px-1.5 py-1 text-sm">Lade …</p>
          )}
          {data &&
            aufenthaltItems.length === 0 &&
            verwaltungItems.length === 0 && (
              <p className="text-muted-foreground px-1.5 py-1 text-sm">
                Keine Aktionen verfügbar.
              </p>
            )}
          {aufenthaltItems.length > 0 && (
            <DropdownMenuGroup>
              <DropdownMenuLabel>Aufenthalt</DropdownMenuLabel>
              {aufenthaltItems.map(renderItem)}
            </DropdownMenuGroup>
          )}
          {canManageGames && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>Verwaltung</DropdownMenuLabel>
                {verwaltungItems.map(renderItem)}
                <DropdownMenuItem onClick={() => setAddCopyOpen(true)}>
                  Weiteres Exemplar
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </>
          )}
          {canManageGames && titleActions.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>Titel</DropdownMenuLabel>
                {titleActions.map((titleAction) => (
                  <DropdownMenuItem
                    key={titleAction.label}
                    onClick={titleAction.onSelect}
                    variant={
                      titleAction.destructive ? "destructive" : undefined
                    }
                  >
                    {titleAction.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {pendingPick && (
        <CopyPickerDialog
          open
          onOpenChange={(open) => {
            if (!open) setPendingPick(null);
          }}
          copies={eligibleCopies(pendingPick)}
          onPick={(copyId) => {
            setChosen({ action: pendingPick, copyId });
            setPendingPick(null);
          }}
        />
      )}

      {chosen && chosenCopy && (
        <CopyActionDialog
          action={chosen.action}
          copy={chosenCopy}
          boardGameId={boardGameId}
          boardGameTitle={boardGameTitle}
          onOpenChange={(open) => {
            if (!open) setChosen(null);
          }}
        />
      )}
      {addCopyOpen && (
        <AddGameCopyDialog
          boardGameId={boardGameId}
          boardGameTitle={boardGameTitle}
          open
          onOpenChange={setAddCopyOpen}
        />
      )}
    </>
  );
}
