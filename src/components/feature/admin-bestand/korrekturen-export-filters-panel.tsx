"use client";

import { Button } from "@/components/ui/button";
import { CycleButton } from "@/components/ui/cycle-button";
import { NativeSelect } from "@/components/ui/native-select";
import { ExportSelectionShortcuts } from "@/components/feature/admin-bestand/export-columns-panel";
import {
  ExportChipGroup,
  ExportLocationFilter,
  type ExportLocationOptions,
} from "@/components/feature/admin-bestand/export-filter-controls";
import { EXPORT_ZUSTAND_OPTIONS } from "@/lib/ludothek/bestand-export-config";
import {
  ALL_CRITERIA,
  DEFAULT_CRITERIA,
  KORREKTUREN_ART_STATES,
  KORREKTUREN_SORT_OPTIONS,
  KORREKTUREN_STATUS_OPTIONS,
  MISSING_CRITERIA,
  defaultKorrekturenFilters,
  withCriteria,
  withSortBy,
  type KorrekturenArt,
  type KorrekturenExportConfig,
  type KorrekturenFilters,
  type KorrekturenSortBy,
} from "@/lib/ludothek/korrekturen-export-config";
import type { MissingKey } from "@/lib/ludothek/missing-data";

const HEADING_CLASS =
  "text-muted-foreground text-xs font-semibold tracking-wide uppercase";

/** Welche Lücken in die Datei führen (ODER), mit Trefferzahl je Lücke. */
export function KorrekturenExportCriteria({
  config,
  counts,
  onChange,
}: {
  config: KorrekturenExportConfig;
  counts: Record<MissingKey, number> | null;
  onChange: (config: KorrekturenExportConfig) => void;
}) {
  const select = (criteria: MissingKey[]) =>
    onChange(withCriteria(config, criteria));

  return (
    <section className="flex min-w-0 flex-col gap-2" aria-label="Lücken">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className={HEADING_CLASS}>Fehlende Angaben</h3>
        <ExportSelectionShortcuts
          summary={`${config.criteria.length} von ${ALL_CRITERIA.length} gewählt`}
          onDefault={() => select([...DEFAULT_CRITERIA])}
          onAll={() => select([...ALL_CRITERIA])}
          onNone={() => select([])}
        />
      </div>
      <ExportChipGroup
        label="Fehlende Angaben"
        hideLabel
        options={MISSING_CRITERIA.map(({ value, label }) => ({
          value,
          label: counts ? `${label} (${counts[value]})` : label,
        }))}
        selected={config.criteria}
        onChange={select}
      />
      <p className="text-muted-foreground text-xs">
        Es genügt, dass einem Exemplar eine der gewählten Angaben fehlt. Eine
        neu gewählte Angabe bringt ihre Spalte mit.
      </p>
    </section>
  );
}

/** Einschränkende Filter (UND) und Sortierung. */
export function KorrekturenExportFilters({
  config,
  locationOptions,
  onChange,
}: {
  config: KorrekturenExportConfig;
  locationOptions: ExportLocationOptions | null;
  onChange: (config: KorrekturenExportConfig) => void;
}) {
  const { filters } = config;
  const change = (patch: Partial<KorrekturenFilters>) =>
    onChange({ ...config, filters: { ...filters, ...patch } });

  return (
    <section className="flex min-w-0 flex-col gap-3" aria-label="Filter">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className={HEADING_CLASS}>Filter und Sortierung</h3>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => change(defaultKorrekturenFilters())}
        >
          Filter zurücksetzen
        </Button>
      </div>
      <ExportChipGroup
        label="Status"
        options={KORREKTUREN_STATUS_OPTIONS}
        selected={filters.status}
        onChange={(status) => change({ status })}
      />
      <ExportChipGroup
        label="Zustand"
        options={EXPORT_ZUSTAND_OPTIONS}
        selected={filters.zustand}
        onChange={(zustand) => change({ zustand })}
      />
      <CycleButton
        label="Art"
        states={KORREKTUREN_ART_STATES}
        value={filters.art}
        onChange={(art) => change({ art: art as KorrekturenArt })}
      />
      <ExportLocationFilter
        standort={filters.standort}
        options={locationOptions}
        onChange={(standort) => change({ standort })}
      />
      <label className="flex flex-col gap-1.5 text-xs font-semibold">
        Sortieren nach
        <NativeSelect
          className="font-normal"
          value={config.sortBy}
          onChange={(event) =>
            onChange(
              withSortBy(config, event.target.value as KorrekturenSortBy),
            )
          }
        >
          {KORREKTUREN_SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      </label>
    </section>
  );
}
