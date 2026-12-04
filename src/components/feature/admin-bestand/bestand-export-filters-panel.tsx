"use client";

import { Button } from "@/components/ui/button";
import { CycleButton } from "@/components/ui/cycle-button";
import {
  ExportChipGroup,
  ExportLocationFilter,
  type ExportLocationOptions,
} from "@/components/feature/admin-bestand/export-filter-controls";
import {
  EXPORT_CYCLE_FILTERS,
  EXPORT_STATUS_OPTIONS,
  EXPORT_ZUSTAND_OPTIONS,
  defaultBestandExportConfig,
  type BestandExportFilters,
} from "@/lib/ludothek/bestand-export-config";

/** Filter des erweiterten Bestands-Exports (#905). */
export function BestandExportFiltersPanel({
  filters,
  locationOptions,
  onChange,
}: {
  filters: BestandExportFilters;
  locationOptions: ExportLocationOptions | null;
  onChange: (filters: BestandExportFilters) => void;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-3" aria-label="Filter">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Filter
        </h3>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => onChange(defaultBestandExportConfig().filters)}
        >
          Filter zurücksetzen
        </Button>
      </div>
      <ExportChipGroup
        label="Status"
        options={EXPORT_STATUS_OPTIONS}
        selected={filters.status}
        onChange={(status) => onChange({ ...filters, status })}
      />
      <ExportChipGroup
        label="Zustand"
        options={EXPORT_ZUSTAND_OPTIONS}
        selected={filters.zustand}
        onChange={(zustand) => onChange({ ...filters, zustand })}
      />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-2">
        {EXPORT_CYCLE_FILTERS.map((filter) => (
          <CycleButton
            key={filter.id}
            label={filter.label}
            states={filter.states}
            value={filters.cycles[filter.id]}
            onChange={(value) =>
              onChange({
                ...filters,
                cycles: { ...filters.cycles, [filter.id]: value },
              })
            }
          />
        ))}
      </div>
      <ExportLocationFilter
        standort={filters.standort}
        options={locationOptions}
        onChange={(standort) => onChange({ ...filters, standort })}
      />
      <p className="text-muted-foreground text-xs">
        Alle Filter gelten zusammen. Bei Status und Zustand genügt eine der
        gewählten Möglichkeiten, ohne Auswahl gilt alles.
      </p>
    </section>
  );
}
