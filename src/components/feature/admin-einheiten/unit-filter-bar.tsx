"use client";

import { IdCombobox, type IdOption } from "@/components/ui/id-combobox";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { SearchInput } from "@/components/ui/search-input";
import { Switch } from "@/components/ui/switch";
import type { KeeperOption } from "@/components/feature/admin-einheiten/assign-keeper-dialog";
import {
  SHELF_CATEGORY_LABELS,
  SHELF_CATEGORY_VALUES,
} from "@/lib/ludothek/shelf-category";
import {
  NO_KEEPER,
  STORAGE_UNIT_KIND_LABELS,
  type UnitTreeFilters,
} from "@/lib/ludothek/unit-tree";

type SelectKey = "kind" | "keeper" | "category" | "occupancy";

/** Suche, Filter und die beiden Anzeige-Schalter über dem Baum (#1041). */
export function UnitFilterBar({
  filters,
  onChange,
  keepers,
  places,
}: {
  filters: UnitTreeFilters;
  onChange: (changed: Partial<UnitTreeFilters>) => void;
  /** Nur Meeples, die tatsächlich etwas verwahren. */
  keepers: KeeperOption[];
  /** Einheiten, in denen etwas steht. */
  places: IdOption[];
}) {
  function select(
    key: SelectKey,
    label: string,
    options: { value: string; label: string }[],
  ) {
    return (
      <NativeSelect
        aria-label={label}
        value={filters[key]}
        onChange={(event) => onChange({ [key]: event.target.value })}
        onClear={filters[key] ? () => onChange({ [key]: "" }) : undefined}
        size="compact"
      >
        <option value="">{label}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
    );
  }

  function toggle(key: "showRetired" | "showEvents", label: string) {
    return (
      <Label className="flex items-center gap-2 text-sm font-normal">
        <Switch
          checked={filters[key]}
          onCheckedChange={(checked) => onChange({ [key]: checked })}
        />
        {label}
      </Label>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {toggle("showEvents", "Event-Einheiten anzeigen")}
        {toggle("showRetired", "Stillgelegte anzeigen")}
      </div>
      <SearchInput
        value={filters.query}
        onChange={(query) => onChange({ query })}
        placeholder="Code, Label, Standort, Verwahrer, Spiel, Inventarnr. …"
      />
      <div className="flex flex-wrap items-center gap-2">
        {select("kind", "Art", [
          { value: "BOX", label: STORAGE_UNIT_KIND_LABELS.BOX },
          { value: "SHELF", label: STORAGE_UNIT_KIND_LABELS.SHELF },
          { value: "COMPARTMENT", label: STORAGE_UNIT_KIND_LABELS.COMPARTMENT },
          { value: "DIGITAL", label: STORAGE_UNIT_KIND_LABELS.DIGITAL },
        ])}
        {select("keeper", "Verwahrer", [
          { value: NO_KEEPER, label: "ohne Verwahrer" },
          ...keepers.map((k) => ({ value: k.id, label: k.displayName })),
        ])}
        {select(
          "category",
          "Regal-Kategorie",
          SHELF_CATEGORY_VALUES.map((value) => ({
            value,
            label: SHELF_CATEGORY_LABELS[value],
          })),
        )}
        {select("occupancy", "Belegung", [
          { value: "filled", label: "mit Spielen" },
          { value: "empty", label: "ohne Spiele" },
        ])}
        <div className="min-w-56">
          <IdCombobox
            options={places}
            value={filters.withinUnitId}
            onValueChange={(withinUnitId) => onChange({ withinUnitId })}
            placeholder="Liegt in Einheit …"
          />
        </div>
      </div>
    </div>
  );
}
