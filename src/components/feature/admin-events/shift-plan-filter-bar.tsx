"use client";

import { Switch } from "@/components/ui/switch";
import type { ShiftPlanFilters } from "@/lib/events/shift-plan-filter";

/** Filterleiste über Helferpool und Grid (#914) — gilt für alle Tage, nicht
 * persistent. */
export function ShiftPlanFilterBar({
  filters,
  onChange,
}: {
  filters: ShiftPlanFilters;
  onChange: (filters: ShiftPlanFilters) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
      <label className="flex items-center gap-2">
        <Switch
          checked={filters.hideFullRoles}
          onCheckedChange={(checked) =>
            onChange({ ...filters, hideFullRoles: checked })
          }
        />
        Volle Rollen ausblenden
      </label>
      <label className="flex items-center gap-2">
        <Switch
          checked={filters.hideAboveAverage}
          onCheckedChange={(checked) =>
            onChange({ ...filters, hideAboveAverage: checked })
          }
        />
        Meeple über Ø-Auslastung ausblenden
      </label>
    </div>
  );
}
