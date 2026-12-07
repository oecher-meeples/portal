"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useIsMobile } from "@/components/ui/use-media-query";
import { UnitFilterBar } from "@/components/feature/admin-einheiten/unit-filter-bar";
import { UnitGamesPanel } from "@/components/feature/admin-einheiten/unit-games-panel";
import { UnitTreeTable } from "@/components/feature/admin-einheiten/unit-tree-table";
import type { UnitMenuContext } from "@/components/feature/admin-einheiten/unit-actions-menu";
import { unitMoveTargets } from "@/lib/ludothek/unit-suggestions";
import type { UnitGame } from "@/lib/ludothek/unit-games";
import type { UnitOverviewRow } from "@/lib/ludothek/unit-overview";
import {
  removeGroup,
  selectionGroups,
  toggleBranch,
  type UnitSelection,
} from "@/lib/ludothek/unit-selection";
import {
  buildUnitTreeRows,
  DEFAULT_UNIT_TREE_FILTERS,
  type UnitSort,
  type UnitSortKey,
} from "@/lib/ludothek/unit-tree";

function toggled(set: ReadonlySet<string>, id: string) {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
}

/** Links der Baum der Aufbewahrungseinheiten, rechts ihre Spiele — auf dem
 * Handy als Overlay (#1041, #1042). */
export function UnitBrowser({
  units,
  games,
  isAdmin,
  menuContext,
}: {
  units: UnitOverviewRow[];
  /** Spiele im Bestand, die in einer Einheit liegen. */
  games: UnitGame[];
  isAdmin: boolean;
  menuContext: UnitMenuContext;
}) {
  const [filters, setFilters] = useState(DEFAULT_UNIT_TREE_FILTERS);
  const [sort, setSort] = useState<UnitSort>({
    key: "code",
    direction: "asc",
  });
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set());
  const [selection, setSelection] = useState<UnitSelection>(new Map());
  const [overlayOpen, setOverlayOpen] = useState(false);
  const isMobile = useIsMobile();

  const rows = buildUnitTreeRows(units, {
    filters,
    sort,
    collapsed,
    revealed,
  });
  const groups = selectionGroups(selection, units, games);

  const keeperIds = new Set(units.map((u) => u.effectiveKeeperMeepleId));
  const parentIds = new Set(units.map((u) => u.parentUnitId));

  function handleSort(key: UnitSortKey) {
    setSort((current) => ({
      key,
      direction:
        current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  }

  function handleToggleGames(unitId: string) {
    if (!selection.has(unitId)) setOverlayOpen(true);
    setSelection(toggleBranch(selection, unitId, units));
  }

  const panel = (
    <UnitGamesPanel
      groups={groups}
      targets={[
        ...menuContext.eventTargets,
        // Ein Ziel ohne Ausschluss: Spiele bilden keine Kreise.
        ...unitMoveTargets("", menuContext.moveOptions, {
          units: false,
          games: true,
        }),
      ]}
      canHandOut={isAdmin}
      onRemove={(id) => setSelection((current) => removeGroup(current, id))}
    />
  );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <UnitFilterBar
        filters={filters}
        onChange={(changed) => {
          setFilters((current) => ({ ...current, ...changed }));
          // Ein neuer Filter verbirgt wieder von vorn.
          setRevealed(new Set());
        }}
        keepers={menuContext.keeperOptions.filter((k) => keeperIds.has(k.id))}
        places={units
          .filter((u) => parentIds.has(u.id))
          .map((u) => ({ id: u.id, label: `${u.code} · ${u.label}` }))}
      />
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0">
          <UnitTreeTable
            rows={rows}
            units={units}
            isAdmin={isAdmin}
            menuContext={menuContext}
            sort={sort}
            onSort={handleSort}
            collapsed={collapsed}
            onToggleCollapsed={(id) => setCollapsed((set) => toggled(set, id))}
            onReveal={(key) => setRevealed((set) => toggled(set, key))}
            shownGames={selection}
            onToggleGames={handleToggleGames}
          />
        </div>
        {!isMobile && <div className="hidden min-w-0 md:block">{panel}</div>}
      </div>

      {isMobile && groups.length > 0 && (
        <>
          <Button
            className="sticky bottom-20 self-center shadow-md"
            onClick={() => setOverlayOpen(true)}
          >
            Spieleliste anzeigen
          </Button>
          <Dialog open={overlayOpen} onOpenChange={setOverlayOpen}>
            <DialogContent className="max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Spiele</DialogTitle>
              </DialogHeader>
              {panel}
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
