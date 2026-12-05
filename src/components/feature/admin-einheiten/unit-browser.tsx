"use client";

import { useState } from "react";
import { UnitFilterBar } from "@/components/feature/admin-einheiten/unit-filter-bar";
import { UnitTreeTable } from "@/components/feature/admin-einheiten/unit-tree-table";
import type { UnitMenuContext } from "@/components/feature/admin-einheiten/unit-actions-menu";
import type { UnitOverviewRow } from "@/lib/ludothek/unit-overview";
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

/** Filterleiste und Baum der Aufbewahrungseinheiten (#1041). */
export function UnitBrowser({
  units,
  isAdmin,
  menuContext,
}: {
  units: UnitOverviewRow[];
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

  const rows = buildUnitTreeRows(units, {
    filters,
    sort,
    collapsed,
    revealed,
  });

  const keeperIds = new Set(units.map((u) => u.effectiveKeeperMeepleId));
  const parentIds = new Set(units.map((u) => u.parentUnitId));

  function handleSort(key: UnitSortKey) {
    setSort((current) => ({
      key,
      direction:
        current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  }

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
      />
    </div>
  );
}
