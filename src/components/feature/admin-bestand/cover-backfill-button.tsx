"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAction } from "@/components/ui/use-action";
import { rehostBoardGameCoverBatch } from "@/lib/ludothek/board-game-cover-backfill";

/** Einmaliger Nachlauf (#1061): lädt Cover mit fremder Adresse stapelweise in
 * den eigenen Speicher. Verschwindet, wenn nichts mehr offen ist. */
export function CoverBackfillButton({
  pendingCount,
}: {
  pendingCount: number;
}) {
  const { run, pending, error } = useAction();
  const [progress, setProgress] = useState<{
    stored: number;
    failed: number;
  } | null>(null);

  if (pendingCount === 0 && !progress) return null;

  async function runAll() {
    const total = { stored: 0, failed: 0 };
    setProgress({ ...total });
    let cursor: string | null = null;
    do {
      const result = await rehostBoardGameCoverBatch(cursor);
      if (!result.success) return { error: result.error };
      total.stored += result.stored;
      total.failed += result.failed;
      setProgress({ ...total });
      cursor = result.nextCursor;
    } while (cursor);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => run(runAll)}
      >
        {pending
          ? "Cover werden geladen …"
          : `Cover nachladen (${pendingCount})`}
      </Button>
      {progress && (
        <p className="text-muted-foreground text-sm" role="status">
          {progress.stored} übernommen, {progress.failed} nicht ladbar
        </p>
      )}
      {error && <p className="text-destructive text-sm">{error}</p>}
    </div>
  );
}
