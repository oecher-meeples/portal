"use client";

import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { IdOption } from "@/components/ui/id-combobox";
import { UnitBulkMenu } from "@/components/feature/admin-einheiten/unit-bulk-menu";
import { UnitGameList } from "@/components/feature/admin-einheiten/unit-game-list";
import type { UnitGame } from "@/lib/ludothek/unit-games";
import type { UnitOverviewRow } from "@/lib/ludothek/unit-overview";

export type UnitGameGroup = { unit: UnitOverviewRow; games: UnitGame[] };

/** Die rechte Spalte: je eingeblendeter Einheit eine flache Gruppe (#1042). */
export function UnitGamesPanel({
  groups,
  targets,
  canHandOut,
  onRemove,
}: {
  groups: UnitGameGroup[];
  targets: IdOption[];
  canHandOut: boolean;
  onRemove: (unitId: string) => void;
}) {
  const copyIds = groups.flatMap((group) => group.games.map((g) => g.copyId));

  if (groups.length === 0) {
    return (
      <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
        Mit dem Pfeil an einer Einheit erscheinen ihre Spiele hier.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">
          {copyIds.length} {copyIds.length === 1 ? "Spiel" : "Spiele"} in der
          Liste
        </p>
        <UnitBulkMenu
          copyIds={copyIds}
          targets={targets}
          canHandOut={canHandOut}
        />
      </div>
      {groups.map(({ unit, games }) => (
        <section key={unit.id} className="rounded-lg border">
          <header className="bg-muted/50 flex items-center gap-2 border-b px-2 py-1.5">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`${unit.code} aus der Liste nehmen`}
              onClick={() => onRemove(unit.id)}
            >
              <ArrowLeft className="size-4" />
            </Button>
            <h2 className="min-w-0 flex-1 truncate text-sm font-medium">
              <span className="font-mono">{unit.code}</span> · {unit.label}
            </h2>
            <span className="text-muted-foreground shrink-0 pr-1 text-sm">
              ({games.length} {games.length === 1 ? "Spiel" : "Spiele"})
            </span>
          </header>
          <div className="px-3">
            <UnitGameList games={games} />
          </div>
        </section>
      ))}
    </div>
  );
}
