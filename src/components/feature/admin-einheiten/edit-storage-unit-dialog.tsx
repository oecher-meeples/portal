"use client";

import { useState } from "react";
import type { ShelfCategory } from "@prisma/client";
import { ActionDialog } from "@/components/ui/action-dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { Field, TextField } from "@/components/ui/field";
import { updateStorageUnit } from "@/components/feature/admin-einheiten/actions";
import {
  SHELF_CATEGORY_LABELS,
  SHELF_CATEGORY_VALUES,
} from "@/lib/ludothek/shelf-category";

export type EditableUnit = {
  id: string;
  code: string;
  label: string;
  locationNote: string | null;
  /** Feste Regal-Kategorie (#276), manuell vergeben — `null` bis gesetzt. */
  category: ShelfCategory | null;
};

/** „Bearbeiten“ einer Einheit (#1040). Code und Art stehen auf dem Etikett und
 * bleiben fest. Wird nur gemountet, solange er offen ist. */
export function EditStorageUnitDialog({
  unit,
  onClose,
}: {
  unit: EditableUnit;
  onClose: () => void;
}) {
  const [label, setLabel] = useState(unit.label);
  const [locationNote, setLocationNote] = useState(unit.locationNote ?? "");
  const [category, setCategory] = useState<ShelfCategory | "">(
    unit.category ?? "",
  );

  return (
    <ActionDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`${unit.code} bearbeiten`}
      submitLabel="Speichern"
      canSubmit={label.trim() !== ""}
      refresh
      action={() =>
        updateStorageUnit(unit.id, {
          label,
          locationNote: locationNote || undefined,
          category: category || null,
        })
      }
    >
      <TextField
        id="unit-label"
        label="Label"
        value={label}
        onChange={(event) => setLabel(event.target.value)}
      />
      <TextField
        id="unit-location"
        label="Ortsangabe"
        value={locationNote}
        onChange={(event) => setLocationNote(event.target.value)}
        placeholder="z. B. Keller links"
      />
      <Field label="Regal-Kategorie" htmlFor="unit-category">
        <NativeSelect
          id="unit-category"
          value={category}
          onChange={(event) =>
            setCategory(event.target.value as ShelfCategory | "")
          }
          size="md"
        >
          <option value="">Keine</option>
          {SHELF_CATEGORY_VALUES.map((value) => (
            <option key={value} value={value}>
              {SHELF_CATEGORY_LABELS[value]}
            </option>
          ))}
        </NativeSelect>
      </Field>
    </ActionDialog>
  );
}
