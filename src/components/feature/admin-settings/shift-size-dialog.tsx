"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { SettingsCardButton } from "@/components/feature/admin-settings/settings-card-button";
import { updateShiftSizeMinutes } from "@/components/feature/admin-settings/actions";
import { SHIFT_SIZE_OPTIONS_MINUTES } from "@/lib/events/shift-slots";

function formatSize(minutes: number): string {
  return `${minutes / 60} Stunde${minutes === 60 ? "" : "n"}`;
}

/** „Schichtgröße"-Karte auf /admin/einstellungen (#768): legt fest, in wie
 * große Schichten der Schichtplan und sein Export das Raster teilen. */
export function ShiftSizeDialog({ minutes }: { minutes: number }) {
  const [value, setValue] = useState(minutes);

  return (
    <ActionDialog
      trigger={
        <SettingsCardButton
          title="Schichtgröße"
          description="Länge einer Schicht im Schichtplan und im Export."
          status={{ label: formatSize(minutes) }}
        />
      }
      title="Schichtgröße"
      description="Ein Drop im Schichtplan vergibt genau eine Schicht dieser Größe; sie lässt sich auf ganze Vielfache vergrößern. Schichten beginnen zur vollen Stunde, die letzte Schicht darf etwas kürzer oder länger sein."
      submitLabel="Speichern"
      action={() => updateShiftSizeMinutes(value)}
      onReset={() => setValue(minutes)}
    >
      <Field label="Schichtgröße" htmlFor="shift-size">
        <NativeSelect
          id="shift-size"
          size="md"
          className="w-full"
          value={value}
          onChange={(event) => setValue(Number(event.target.value))}
        >
          {SHIFT_SIZE_OPTIONS_MINUTES.map((option) => (
            <option key={option} value={option}>
              {formatSize(option)}
            </option>
          ))}
        </NativeSelect>
      </Field>
    </ActionDialog>
  );
}
