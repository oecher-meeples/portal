"use client";

import { useEffect, useState } from "react";
import { TextField } from "@/components/ui/field";
import { canChangeAssignedInventoryNumber } from "@/lib/ludothek/game-copies";

/** Inventarnummer-Eingabe der Exemplar-Dialoge (#543) — nur positive
 * Ganzzahlen. Der Wert bleibt Text (leer = keine Nummer); geparst wird erst
 * in `exemplarFormToCopyInput()`, geprüft serverseitig. */
export function InventoryNumberField({
  id,
  value,
  onChange,
  assigned = false,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Bereits vergeben: nur noch von Admins änderbar (#1012). */
  assigned?: boolean;
}) {
  const [mayOverride, setMayOverride] = useState(false);
  useEffect(() => {
    if (assigned) void canChangeAssignedInventoryNumber().then(setMayOverride);
  }, [assigned]);
  const locked = assigned && !mayOverride;

  return (
    <TextField
      id={id}
      label="Inventarnummer"
      type="number"
      inputMode="numeric"
      min={1}
      step={1}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={locked}
      hint={
        assigned &&
        (locked
          ? "Vergeben und nicht mehr änderbar."
          : "Bereits vergeben. Als Admin änderbar, Etikett am Karton anpassen.")
      }
    />
  );
}
