"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import {
  deleteBoardGame,
  deleteGameCopy,
  previewBoardGameDeletion,
  previewGameCopyDeletion,
  type DeletionImpact,
} from "@/lib/ludothek/game-deletion";

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

/** Aufzählung dessen, was mit gelöscht wird („3 Exemplare, 12 Aufenthalte …“). */
function impactSummary(kind: "copy" | "title", impact: DeletionImpact) {
  return [
    kind === "title" ? plural(impact.copies, "Exemplar", "Exemplare") : null,
    plural(impact.holdings, "Aufenthalt", "Aufenthalte"),
    plural(impact.checks, "Prüfung", "Prüfungen"),
    plural(impact.eventLoans, "Event-Ausleihe", "Event-Ausleihen"),
  ]
    .filter(Boolean)
    .join(", ");
}

/**
 * Notfall-Löschung von Exemplar oder Titel (#796): `destructive`, nennt vor
 * der Bestätigung konkret, was mit gelöscht wird, und ist als unwiderruflich
 * markiert. Nur für `games:manage` + `admin:access`, die Action prüft das
 * selbst. Mit `open` von außen gesteuert (Menü), mit `withTrigger` als
 * eigener Button (Titelblock der Spieledetailseite).
 */
export function HardDeleteDialog({
  kind,
  id,
  title,
  copyLabel,
  open,
  onOpenChange,
  withTrigger = false,
}: {
  kind: "copy" | "title";
  id: string;
  /** Titel des Spiels. */
  title: string;
  /** Beschriftung des Exemplars („Inv.-Nr. 12“), nur bei `copy`. */
  copyLabel?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  withTrigger?: boolean;
}) {
  const [impact, setImpact] = useState<DeletionImpact | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  async function loadImpact() {
    setImpact(null);
    setLoadError(null);
    const result =
      kind === "copy"
        ? await previewGameCopyDeletion(id)
        : await previewBoardGameDeletion(id);
    if ("error" in result) setLoadError(result.error);
    else setImpact(result);
  }

  const blocked = kind === "title" && (impact?.privateEntries ?? 0) > 0;
  const subject =
    kind === "copy"
      ? `Exemplar${copyLabel ? ` ${copyLabel}` : ""} von „${title}“`
      : `Titel „${title}“`;

  return (
    <ActionDialog
      refresh
      trigger={
        withTrigger ? (
          <Button variant="destructive" size="sm">
            {kind === "copy" ? "Exemplar löschen" : "Titel löschen"}
          </Button>
        ) : undefined
      }
      open={open}
      onOpenChange={onOpenChange}
      onOpen={loadImpact}
      title={`${subject} löschen`}
      description="Notfall-Werkzeug: Das Löschen ist unwiderruflich und wird protokolliert."
      submitLabel="Endgültig löschen"
      submitVariant="destructive"
      canSubmit={impact !== null && !blocked}
      action={() =>
        kind === "copy" ? deleteGameCopy(id) : deleteBoardGame(id)
      }
      onReset={() => {
        setImpact(null);
        setLoadError(null);
      }}
    >
      {loadError && (
        <p role="alert" className="text-destructive text-sm">
          {loadError}
        </p>
      )}
      {!impact && !loadError && (
        <p className="text-muted-foreground text-sm">Prüfe Folgen …</p>
      )}
      {impact && (
        <div className="flex flex-col gap-2 text-sm">
          <p>
            Mit {subject} werden unwiderruflich gelöscht:{" "}
            <strong>{impactSummary(kind, impact)}</strong>.
          </p>
          {blocked && (
            <p role="alert" className="text-destructive">
              Der Titel steht in{" "}
              {plural(
                impact.privateEntries,
                "privaten Sammlung",
                "privaten Sammlungen",
              )}{" "}
              und lässt sich deshalb nicht löschen.
            </p>
          )}
        </div>
      )}
    </ActionDialog>
  );
}
