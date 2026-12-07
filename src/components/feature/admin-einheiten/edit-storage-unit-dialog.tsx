"use client";

import { LINKED_TEXT_HINT } from "@/lib/utils/linked-text";
import { useState } from "react";
import type { ShelfCategory, StorageUnitKind } from "@prisma/client";
import { ActionDialog } from "@/components/ui/action-dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Field, TextField } from "@/components/ui/field";
import { updateStorageUnit } from "@/components/feature/admin-einheiten/actions";
import {
  UnitKindPicker,
  type CreatableUnitKind,
} from "@/components/feature/admin-einheiten/unit-kind-picker";
import {
  SHELF_CATEGORY_LABELS,
  SHELF_CATEGORY_VALUES,
} from "@/lib/ludothek/shelf-category";

export type EditableUnit = {
  id: string;
  code: string;
  kind: StorageUnitKind;
  label: string;
  /** #1113 */
  locked: boolean;
  acceptsGames: boolean;
  locationNote: string | null;
  /** Feste Regal-Kategorie (#276), manuell vergeben — `null` bis gesetzt. */
  category: ShelfCategory | null;
};

/** „Bearbeiten“ einer Einheit (#1040). Code und Art sind änderbar (#1120):
 * Der bisherige Code bleibt als Alias gültig, gedruckte Etiketten lösen also
 * weiter auf. Event-Einheiten behalten ihre Art. Wird nur gemountet, solange
 * er offen ist. */
export function EditStorageUnitDialog({
  unit,
  onClose,
}: {
  unit: EditableUnit;
  onClose: () => void;
}) {
  const [label, setLabel] = useState(unit.label);
  const [code, setCode] = useState(unit.code);
  const [kind, setKind] = useState(unit.kind);
  const [locked, setLocked] = useState(unit.locked);
  const [acceptsGames, setAcceptsGames] = useState(unit.acceptsGames);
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
      canSubmit={label.trim() !== "" && code.trim() !== ""}
      refresh
      action={() =>
        updateStorageUnit(unit.id, {
          label,
          code,
          kind,
          locked,
          acceptsGames,
          locationNote: locationNote || undefined,
          category: category || null,
        })
      }
    >
      {unit.kind !== "EVENT" && (
        <UnitKindPicker value={kind as CreatableUnitKind} onChange={setKind} />
      )}
      <TextField
        id="unit-code"
        label="Code"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        hint={
          code.trim().toUpperCase() !== unit.code
            ? `${unit.code} bleibt als Alias gültig.`
            : undefined
        }
      />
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
        hint={LINKED_TEXT_HINT}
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
      {[
        {
          id: "unit-locked",
          label: "Gesperrt: lässt sich nicht umlagern, keine Einheit hinein",
          checked: locked,
          onChange: setLocked,
        },
        {
          id: "unit-accepts-games",
          label: "Kann Spiele aufnehmen",
          checked: acceptsGames,
          onChange: setAcceptsGames,
        },
      ].map((toggle) => (
        <Label
          key={toggle.id}
          className="flex items-center gap-2 text-sm font-normal"
        >
          <Switch
            id={toggle.id}
            checked={toggle.checked}
            onCheckedChange={toggle.onChange}
          />
          {toggle.label}
        </Label>
      ))}
    </ActionDialog>
  );
}
