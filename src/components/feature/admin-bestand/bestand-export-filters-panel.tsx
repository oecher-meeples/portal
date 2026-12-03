"use client";

import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CycleButton } from "@/components/ui/cycle-button";
import { IdCombobox, type IdOption } from "@/components/ui/id-combobox";
import {
  EXPORT_CYCLE_FILTERS,
  EXPORT_STATUS_OPTIONS,
  EXPORT_ZUSTAND_OPTIONS,
  defaultBestandExportConfig,
  type BestandExportFilters,
} from "@/lib/ludothek/bestand-export-config";
import { toggleValue } from "@/lib/ludothek/bestand-export-edit";
import { cn } from "@/lib/utils/cn";

export type ExportLocationOptions = { people: IdOption[]; units: IdOption[] };

function ChipGroup<T extends string>({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  selected: T[];
  onChange: (selected: T[]) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const active = selected.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(toggleValue(selected, option.value))}
              className={cn(
                "rounded-full border px-3 py-1 text-sm transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground font-medium"
                  : "hover:border-primary/60",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const PERSON_PREFIX = "m:";
const UNIT_PREFIX = "u:";

/** Standortfilter: Person oder Aufbewahrungseinheit per Autovervollständigung,
 * die Auswahl bleibt als entfernbare Marke sichtbar. */
function LocationFilter({
  standort,
  options,
  onChange,
}: {
  standort: BestandExportFilters["standort"];
  options: ExportLocationOptions | null;
  onChange: (standort: BestandExportFilters["standort"]) => void;
}) {
  const entries: IdOption[] = [
    ...(options?.people ?? []).map((person) => ({
      id: PERSON_PREFIX + person.id,
      label: `Person: ${person.label}`,
    })),
    ...(options?.units ?? []).map((unit) => ({
      id: UNIT_PREFIX + unit.id,
      label: `Einheit: ${unit.label}`,
    })),
  ];
  const chosen = [
    ...standort.memberIds.map((id) => PERSON_PREFIX + id),
    ...standort.unitIds.map((id) => UNIT_PREFIX + id),
  ];
  const available = entries.filter((entry) => !chosen.includes(entry.id));

  function add(id: string | null) {
    if (!id) return;
    const raw = id.slice(2);
    onChange(
      id.startsWith(PERSON_PREFIX)
        ? { ...standort, memberIds: [...standort.memberIds, raw] }
        : { ...standort, unitIds: [...standort.unitIds, raw] },
    );
  }

  function remove(id: string) {
    const raw = id.slice(2);
    onChange(
      id.startsWith(PERSON_PREFIX)
        ? {
            ...standort,
            memberIds: standort.memberIds.filter((x) => x !== raw),
          }
        : { ...standort, unitIds: standort.unitIds.filter((x) => x !== raw) },
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold">Standort oder Person</span>
      <IdCombobox
        options={available}
        value={null}
        onValueChange={add}
        placeholder="Person oder Aufbewahrungseinheit suchen …"
      />
      {chosen.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {chosen.map((id) => {
            const label =
              entries.find((entry) => entry.id === id)?.label ?? "Unbekannt";
            return (
              <li key={id}>
                <Badge className="h-6 gap-1 pr-1">
                  {label}
                  <button
                    type="button"
                    aria-label={`${label} entfernen`}
                    onClick={() => remove(id)}
                    className="hover:bg-primary-foreground/20 rounded-full p-0.5"
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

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
      <ChipGroup
        label="Status"
        options={EXPORT_STATUS_OPTIONS}
        selected={filters.status}
        onChange={(status) => onChange({ ...filters, status })}
      />
      <ChipGroup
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
      <LocationFilter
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
