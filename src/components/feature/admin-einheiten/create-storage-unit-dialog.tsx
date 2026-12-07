"use client";

import { LINKED_TEXT_HINT } from "@/lib/utils/linked-text";
import { useState } from "react";
import { Plus } from "lucide-react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import {
  UnitKindPicker,
  type CreatableUnitKind,
} from "@/components/feature/admin-einheiten/unit-kind-picker";
import { createStorageUnit } from "@/components/feature/admin-einheiten/actions";

/** Ein gescanntes, noch unbekanntes Einheiten-Etikett
 * (`/admin/einheiten?neu=e-0001`, #549) — der Code steht damit fest, die Art
 * steht seit #1120 nicht mehr im Code und wird gewählt. */
export type ScannedUnitPrefill = { code: string };

export function CreateStorageUnitDialog({
  prefill,
}: {
  prefill?: ScannedUnitPrefill;
} = {}) {
  const [open, setOpen] = useState(Boolean(prefill));
  // Nur fürs erste Anlegen — danach ist der Code vergeben, der nächste
  // Dialog vergibt wieder fortlaufend.
  const [scanned, setScanned] = useState(prefill);
  const [kind, setKind] = useState<CreatableUnitKind>("BOX");
  const [label, setLabel] = useState("");
  const [locationNote, setLocationNote] = useState("");

  function reset() {
    setKind("BOX");
    setLabel("");
    setLocationNote("");
  }

  return (
    <ActionDialog
      trigger={
        <Button className="gap-1.5">
          <Plus className="size-4" />
          Einheit anlegen
        </Button>
      }
      open={open}
      onOpenChange={setOpen}
      title="Neue Aufbewahrungseinheit"
      description={
        scanned
          ? `Code ${scanned.code} vom gescannten Etikett.`
          : "Der Code (z. B. OM-E-0004) wird automatisch fortlaufend vergeben."
      }
      submitLabel="Einheit anlegen"
      pendingLabel="Lege an…"
      canSubmit={Boolean(label.trim())}
      action={async () => {
        const result = await createStorageUnit({
          kind,
          label,
          code: scanned?.code,
          locationNote: locationNote || undefined,
        });
        if (!("error" in result)) setScanned(undefined);
        return result;
      }}
      onReset={reset}
    >
      <UnitKindPicker value={kind} onChange={setKind} />

      <TextField
        id="unit-label"
        label="Label"
        value={label}
        onChange={(event) => setLabel(event.target.value)}
        required
      />
      <TextField
        id="unit-location"
        label="Ortsangabe (optional)"
        value={locationNote}
        onChange={(event) => setLocationNote(event.target.value)}
        placeholder="z. B. Keller links"
        hint={LINKED_TEXT_HINT}
      />
    </ActionDialog>
  );
}
