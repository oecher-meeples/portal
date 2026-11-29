"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { cleanupEventGames } from "@/components/feature/admin-events/games-actions";
import type { EventShelfDecision } from "@/lib/ludothek/event-unit-cleanup";
import type { EventUnitTreeNode } from "@/lib/ludothek/event-unit-tree";

/** Dialog „Angehängte Aufbewahrungseinheiten löschen oder stilllegen?“ (#757). */
export function GamesCleanupDialog({
  eventId,
  units,
  blockedReason,
}: {
  eventId: string;
  units: EventUnitTreeNode[];
  /** Warum Aufräumen noch nicht geht; deaktiviert den Button mit diesem Hinweis. */
  blockedReason: string | null;
}) {
  const [decisions, setDecisions] = useState<
    Record<string, EventShelfDecision>
  >({});
  const eventShelves = units.filter((unit) => unit.createdForEvent);
  const permanent = units.filter((unit) => !unit.createdForEvent);

  return (
    <div className="flex flex-col gap-1">
      <ActionDialog
        trigger={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={blockedReason !== null}
          >
            Event-Einheit aufräumen
          </Button>
        }
        title="Angehängte Aufbewahrungseinheiten löschen oder stilllegen?"
        description="Danach wird die Event-Einheit stillgelegt (mit Historie) oder gelöscht (ohne). Die Historie „Spiel war bei diesem Event“ bleibt erhalten."
        submitLabel="Aufräumen"
        pendingLabel="Räume auf…"
        submitVariant="destructive"
        action={() => cleanupEventGames(eventId, decisions)}
        onReset={() => setDecisions({})}
      >
        <div className="flex flex-col gap-3 text-sm">
          {eventShelves.map((unit) => (
            <div
              key={unit.id}
              className="flex items-center justify-between gap-2"
            >
              <label htmlFor={`cleanup-${unit.id}`}>
                {unit.label}{" "}
                <span className="text-muted-foreground font-mono text-xs">
                  {unit.code}
                </span>
              </label>
              <NativeSelect
                id={`cleanup-${unit.id}`}
                size="compact"
                value={decisions[unit.id] ?? "retire"}
                onChange={(event) =>
                  setDecisions((current) => ({
                    ...current,
                    [unit.id]: event.target.value as EventShelfDecision,
                  }))
                }
              >
                <option value="retire">Stilllegen</option>
                <option value="delete">Löschen</option>
              </NativeSelect>
            </div>
          ))}
          {permanent.map((unit) => (
            <p key={unit.id} className="text-muted-foreground">
              {unit.label}{" "}
              <span className="font-mono text-xs">{unit.code}</span> — wird nur
              abgehängt und bleibt aktiv.
            </p>
          ))}
          {units.length === 0 && (
            <p className="text-muted-foreground">
              Keine angehängten Einheiten.
            </p>
          )}
        </div>
      </ActionDialog>
      {blockedReason && (
        <p className="text-muted-foreground text-xs">{blockedReason}</p>
      )}
    </div>
  );
}
