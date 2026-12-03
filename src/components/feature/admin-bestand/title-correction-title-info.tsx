"use client";

import { useState, type ReactNode } from "react";
import { StatusPill } from "@/components/ui/status-pill";
import { useAction } from "@/components/ui/use-action";
import { GamePageLinkButton } from "@/components/entities/game-page-link-button";
import { BggIdField } from "@/components/widgets/board-game/bgg-id-field";
import { EanField } from "@/components/widgets/board-game/ean-field";
import { TitleOverviewDialog } from "@/components/widgets/board-game/title-overview-dialog";
import {
  changeTitleEans,
  saveTitleBggId,
} from "@/lib/ludothek/title-correction-actions";
import type { CorrectionRow } from "@/lib/ludothek/title-corrections";
import type { TitleConflict } from "@/lib/ludothek/title-conflicts";

export type ReportConflicts = (
  boardGameId: string,
  conflicts: TitleConflict[],
) => void;

/** Die Titel-Alternativen aktualisieren sich über die Server-Antwort. */
const keepServerValue = () => {};

function Missing() {
  return <StatusPill label="fehlt" tone="warning" />;
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground w-14 shrink-0 text-xs">
        {label}
      </span>
      {children}
    </div>
  );
}

function BggIdEditor({
  row,
  onConflicts,
}: {
  row: CorrectionRow;
  onConflicts: ReportConflicts;
}) {
  const saved = row.bggId?.toString() ?? "";
  const [draft, setDraft] = useState(saved);
  const { run, error } = useAction();

  function commit(value: string) {
    if (value.trim() === saved) return;
    void run(async () => {
      const result = await saveTitleBggId(row.id, value);
      if (!("conflicts" in result) || !result.conflicts) return result;
      if (result.conflicts.length > 0) {
        setDraft(saved);
        onConflicts(row.id, result.conflicts);
      }
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <BggIdField
        idPrefix={`correction-${row.id}`}
        value={draft}
        title={row.title}
        onChange={setDraft}
        onCommit={commit}
        inputClassName={saved ? undefined : "border-amber-500"}
      />
      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}

function EanEditor({
  row,
  onConflicts,
}: {
  row: CorrectionRow;
  onConflicts: ReportConflicts;
}) {
  const { run, error } = useAction();

  function change(next: string[]) {
    const add = next.filter((ean) => !row.eans.includes(ean));
    const remove = row.eans.filter((ean) => !next.includes(ean));
    if (add.length === 0 && remove.length === 0) return;
    void run(async () => {
      const result = await changeTitleEans(row.id, { add, remove });
      if (!("conflicts" in result) || !result.conflicts) return result;
      if (result.conflicts.length > 0) onConflicts(row.id, result.conflicts);
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <EanField
        idPrefix={`correction-${row.id}`}
        values={row.eans}
        onChange={change}
        title={row.title}
        alternateTitles={[row.secondaryTitle ?? "", ...row.alternateNames]}
        boardGameId={row.id}
        addDraftOnBlur
        hideHint
      />
      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}

/** Mittlere Spalte einer Zeile: BGG-ID, Titel und EAN, lesend oder bearbeitbar. */
export function TitleCorrectionTitleInfo({
  row,
  editing,
  onConflicts,
}: {
  row: CorrectionRow;
  editing: boolean;
  onConflicts: ReportConflicts;
}) {
  const names = (
    <div className="flex min-w-0 flex-col gap-0.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold break-words">{row.title}</span>
        <GamePageLinkButton boardGameSlug={row.slug} gameTitle={row.title} />
      </div>
      <span className="text-muted-foreground">
        {row.secondaryTitle ?? "Kein Sekundärtitel"}
      </span>
    </div>
  );

  if (editing) {
    return (
      <div className="flex min-w-0 flex-col gap-3">
        <BggIdEditor
          key={row.bggId ?? "none"}
          row={row}
          onConflicts={onConflicts}
        />
        {names}
        <div>
          <TitleOverviewDialog
            boardGameId={row.id}
            title={row.title}
            secondaryTitle={row.secondaryTitle ?? ""}
            onTitleChange={keepServerValue}
            onSecondaryTitleChange={keepServerValue}
          />
        </div>
        <EanEditor row={row} onConflicts={onConflicts} />
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Line label="BGG-ID">
        {row.bggId === null ? <Missing /> : <span>{row.bggId}</span>}
      </Line>
      {names}
      <Line label="EAN">
        {row.eans.length === 0 ? (
          <Missing />
        ) : (
          <>
            <span className="truncate font-mono">{row.eans[0]}</span>
            <span
              className="bg-muted shrink-0 rounded-full px-2 py-0.5 text-xs"
              title={row.eans.join(", ")}
            >
              {row.eans.length} {row.eans.length === 1 ? "EAN" : "EANs"}
            </span>
          </>
        )}
      </Line>
    </div>
  );
}
