"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { formatDatePlain } from "@/lib/utils/format";
import type { Validator } from "@/components/ui/constraints";
import { CalendarPanel } from "@/components/ui/date-picker-calendar";
import { DatePickerField } from "@/components/ui/date-picker-field";
import {
  parseValue,
  formatValue,
  isSameDate,
  type OpenAt,
} from "@/components/ui/date-picker-shared";

/**
 * Fachfreier DatePicker (Live-Review F3) — löst den nativen
 * `<input type="date">` ab, der je nach Browser/OS uneinheitlich aussieht.
 * Drop-in-Ersatz für die frühere `TextField type="date"`-Stelle: `value`/
 * `onChange` transportieren weiterhin ein "yyyy-mm-dd"-String wie ein
 * natives Date-Input.
 */
export function DatePicker({
  id,
  label,
  labelHint,
  value,
  onChange,
  validate,
  fieldClassName,
  required,
  disabled,
  openAt = "Year",
}: {
  id: string;
  label: ReactNode;
  /** Live-Review F5 — z. B. das aus `value` berechnete Alter beim
   * Geburtsdatum-Feld ("(34 Jahre)"), gedämpft neben dem Label. Nur gesetzt,
   * solange der Aufrufer etwas zu zeigen hat. */
  labelHint?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  /** Live-Review F4 — sperrt einzelne Tage im Kalender, siehe `constraints.ts`. */
  validate?: Validator;
  fieldClassName?: string;
  required?: boolean;
  disabled?: boolean;
  /** Startansicht beim Öffnen des Popups. Default `"Year"` — kein
   * Verhaltensbruch für bestehende Aufrufer. Für Termine nahe der Gegenwart
   * (z. B. LFG-Dialog) `"Month"`, um die unnötige Jahresauswahl zu
   * überspringen; Navigation zur Jahresansicht bleibt über den
   * Jahres-Button in der Monatsansicht weiterhin möglich. */
  openAt?: OpenAt;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseValue(value);

  return (
    <DatePickerField
      id={id}
      label={
        labelHint ? (
          <span className="flex items-baseline gap-1.5">
            {label}
            <span className="text-muted-foreground font-normal">
              {labelHint}
            </span>
          </span>
        ) : (
          label
        )
      }
      fieldClassName={fieldClassName}
      required={required}
      disabled={disabled}
      open={open}
      onOpenChange={setOpen}
      text={selected ? formatDatePlain(value) : "Datum wählen"}
      isEmpty={!selected}
    >
      <CalendarPanel
        anchor={selected}
        openAt={openAt}
        validate={validate}
        isSelected={(date) => isSameDate(selected, date)}
        onPickDay={(date) => {
          onChange(formatValue(date));
          setOpen(false);
        }}
        footer={
          selected && (
            <p className="text-muted-foreground text-xs">
              Ausgewählt: {formatDatePlain(formatValue(selected))}
            </p>
          )
        }
      />
    </DatePickerField>
  );
}
