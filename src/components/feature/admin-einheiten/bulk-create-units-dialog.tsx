"use client";

import { useState } from "react";
import { CopyPlus } from "lucide-react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { Field, TextField } from "@/components/ui/field";
import { IdCombobox, type IdOption } from "@/components/ui/id-combobox";
import {
  UnitKindPicker,
  type CreatableUnitKind,
} from "@/components/feature/admin-einheiten/unit-kind-picker";
import { createStorageUnitsBulk } from "@/components/feature/admin-einheiten/actions";
import {
  BULK_UNIT_MAX,
  hasNumberPlaceholder,
} from "@/lib/ludothek/storage-unit-bulk-plan";

/**
 * Legt mehrere Einheiten nach Label-Muster an (#1112): `Regal x` ergibt
 * `Regal 1`, `Regal 2`, … — schon vergebene Labels werden übersprungen,
 * die Anzahl zählt nur neue Einheiten.
 */
export function BulkCreateUnitsDialog({
  parentOptions,
}: {
  parentOptions: IdOption[];
}) {
  const [kind, setKind] = useState<CreatableUnitKind>("SHELF");
  const [parentUnitId, setParentUnitId] = useState<string | null>(null);
  const [count, setCount] = useState("1");
  const [pattern, setPattern] = useState("Regal x");

  const countNumber = Number(count);
  const validCount =
    Number.isInteger(countNumber) &&
    countNumber >= 1 &&
    countNumber <= BULK_UNIT_MAX;
  const validPattern = hasNumberPlaceholder(pattern);

  function reset() {
    setKind("SHELF");
    setParentUnitId(null);
    setCount("1");
    setPattern("Regal x");
  }

  return (
    <ActionDialog
      trigger={
        <Button variant="outline" className="gap-1.5">
          <CopyPlus className="size-4" />
          Mehrere anlegen
        </Button>
      }
      title="Mehrere Einheiten anlegen"
      description="Das „x“ im Label wird fortlaufend nummeriert. Schon vergebene Labels werden übersprungen, die Anzahl zählt nur neue Einheiten."
      submitLabel={validCount ? `${countNumber} anlegen` : "Anlegen"}
      pendingLabel="Lege an…"
      canSubmit={validCount && validPattern}
      action={() =>
        createStorageUnitsBulk({
          kind,
          pattern,
          count: countNumber,
          parentUnitId,
        })
      }
      onReset={reset}
    >
      <UnitKindPicker value={kind} onChange={setKind} />
      <Field label="Übergeordnete Einheit (optional)">
        <IdCombobox
          options={parentOptions}
          value={parentUnitId}
          onValueChange={setParentUnitId}
          placeholder="z. B. Lager Keller"
        />
      </Field>
      <TextField
        id="bulk-unit-count"
        label="Anzahl neuer Einheiten"
        type="number"
        inputMode="numeric"
        min={1}
        max={BULK_UNIT_MAX}
        value={count}
        onChange={(event) => setCount(event.target.value)}
        required
      />
      <TextField
        id="bulk-unit-pattern"
        label="Label"
        value={pattern}
        onChange={(event) => setPattern(event.target.value)}
        hint={
          validPattern ? undefined : "Ein „x“ als Platzhalter für die Nummer."
        }
        required
      />
    </ActionDialog>
  );
}
