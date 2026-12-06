import { StatusPill } from "@/components/ui/status-pill";
import { HistoryList } from "@/components/ui/history-list";
import { GameCopyCheckResultPill } from "@/components/entities/game-copy-check-result-pill";
import { Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import type { CopyHistory } from "@/lib/ludothek/copy-history";
import { deleteGameHolding } from "@/lib/ludothek/game-deletion";

/**
 * Die Historien eines Exemplars hinter seinem Akkordeon (#849: nur noch
 * Historie, die Aktionen stehen im ⋮-Menü). Die Kontroll-Historie (#599)
 * kommt nur für `games:manage` mit (`history.checks !== null`).
 */
export function GameCopyExpandedDetails({ history }: { history: CopyHistory }) {
  return (
    <div className="flex flex-col gap-4 border-t pt-4">
      {history.holdings.length > 0 && (
        <HistoryList
          title="Aufenthalts-Historie"
          items={history.holdings}
          hint={
            history.holdingsTruncated
              ? "Ältere Aufenthalte werden nicht angezeigt."
              : undefined
          }
          renderItem={(entry) => (
            <>
              <span className="font-medium">
                {entry.origin} → {entry.target}
                {!entry.confirmedAt && (
                  <StatusPill
                    label="unbestätigt"
                    tone="warning"
                    className="ml-2"
                  />
                )}
              </span>
              <span className="text-muted-foreground text-xs">
                {entry.startedAt}
                {entry.endedAt ? ` – ${entry.endedAt}` : " – aktuell"} · erfasst
                von {entry.recordedByName}
              </span>
              {history.canDeleteHoldings && (
                <ActionButton
                  action={deleteGameHolding.bind(null, entry.id)}
                  confirm="Notfall: Diesen Aufenthalt unwiderruflich löschen? Die Löschung wird protokolliert."
                  variant="ghost"
                  size="sm"
                  className="text-destructive self-start"
                  wrapperClassName="items-start"
                >
                  <Trash2 /> Löschen
                </ActionButton>
              )}
            </>
          )}
        />
      )}

      {history.checks && history.checks.length > 0 && (
        <HistoryList
          title="Kontroll-Historie"
          items={history.checks}
          renderItem={(check) => (
            <>
              <span className="flex flex-wrap items-center gap-2">
                <GameCopyCheckResultPill result={check.result} />
                {check.note && <span className="min-w-0">{check.note}</span>}
              </span>
              <span className="text-muted-foreground text-xs">
                {check.checkedAt} · kontrolliert von {check.checkedByName}
              </span>
            </>
          )}
        />
      )}
    </div>
  );
}
