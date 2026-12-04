"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { IdCombobox, type IdOption } from "@/components/ui/id-combobox";
import { listBestandExportLocationOptions } from "@/lib/ludothek/bestand-csv";
import type { ExportStandort } from "@/lib/ludothek/export-config-storage";
import { toggleValue } from "@/lib/ludothek/export-edit";
import { cn } from "@/lib/utils/cn";

export type ExportLocationOptions = { people: IdOption[]; units: IdOption[] };

/** Auswahl für den Standortfilter; `load` beim Öffnen des Dialogs aufrufen. */
export function useExportLocationOptions() {
  const [options, setOptions] = useState<ExportLocationOptions | null>(null);

  async function load() {
    const result = await listBestandExportLocationOptions();
    if (result.success) setOptions(result);
  }

  return { options, load };
}

/** Mehrfachauswahl als Chips. */
export function ExportChipGroup<T extends string>({
  label,
  options,
  selected,
  onChange,
  hideLabel = false,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  selected: T[];
  onChange: (selected: T[]) => void;
  /** Wenn die Überschrift schon darüber steht. */
  hideLabel?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5">
      {!hideLabel && <span className="text-xs font-semibold">{label}</span>}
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
export function ExportLocationFilter({
  standort,
  options,
  onChange,
}: {
  standort: ExportStandort;
  options: ExportLocationOptions | null;
  onChange: (standort: ExportStandort) => void;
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
