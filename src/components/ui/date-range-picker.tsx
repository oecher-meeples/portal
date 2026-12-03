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
  isBeforeDate,
  type SelectedDate,
  type OpenAt,
} from "@/components/ui/date-picker-shared";

export type DateRangeValue = { start: string; end: string };

/**
 * Bereichsauswahl-Tagesansicht (#458) — anders als `DatePickerPanel`
 * (Einzeldatum, schließt sofort) bleibt das Popup nach der Start-Auswahl
 * offen und derselbe Klick-Flow legt das Ende fest:
 *
 * - Kein Ende gesetzt → nächster Klick setzt den Start (auch, um einen
 *   bereits vollständigen Bereich neu zu beginnen).
 * - Start gesetzt, Ende noch offen → nächster Klick ist der "zweite Schritt":
 *   derselbe Tag wie Start → kein Ende (Ein-Tages-Termin); ein Tag vor Start
 *   → Swap (der frühere Tag wird neuer Start, der alte Start wird Ende); ein
 *   Tag nach Start → normales Ende.
 *
 * Beide Fälle außer "kein Ende gesetzt" schließen das Popup automatisch.
 */
function DateRangePickerPanel({
  start,
  end,
  onChange,
  onCommit,
  validate,
  openAt,
}: {
  start: SelectedDate;
  end: SelectedDate;
  onChange: (start: SelectedDate, end: SelectedDate) => void;
  /** Schließt das Popup — nach allem außer der reinen Start-Auswahl. */
  onCommit: () => void;
  validate?: Validator;
  openAt: OpenAt;
}) {
  function handleDayClick(clicked: SelectedDate) {
    // Kein Start, oder bereits ein vollständiger Bereich — neu beginnen.
    if (!start || end) {
      onChange(clicked, null);
      return;
    }

    // Start gesetzt, Ende noch offen — zweiter Schritt.
    if (isSameDate(clicked, start)) {
      onChange(start, null);
      onCommit();
      return;
    }
    if (isBeforeDate(clicked, start)) {
      onChange(clicked, start);
      onCommit();
      return;
    }
    onChange(start, clicked);
    onCommit();
  }

  return (
    <CalendarPanel
      anchor={start}
      openAt={openAt}
      validate={validate}
      isSelected={(date) => isSameDate(start, date) || isSameDate(end, date)}
      isInRange={(date) => isBeforeDate(start, date) && isBeforeDate(date, end)}
      onPickDay={handleDayClick}
      hint={
        <p className="text-muted-foreground text-xs font-medium">
          {!start || end ? "Beginn wählen" : "Ende wählen"}
        </p>
      }
      footer={
        <p className="text-muted-foreground text-xs">
          {start && end
            ? `${formatDatePlain(formatValue(start))} – ${formatDatePlain(formatValue(end))}`
            : start
              ? `Beginn: ${formatDatePlain(formatValue(start))}`
              : "Kein Zeitraum ausgewählt"}
        </p>
      }
    />
  );
}

/**
 * Datumsbereichs-Feld (#458) — ersetzt zwei unabhängige `DatePicker`-
 * Instanzen für Beginn/Ende: ein Popup, ein zusammenhängender Klick-Flow.
 * Wie `DatePicker` transportieren `value.start`/`value.end` "yyyy-mm-dd"-
 * Strings, `end` bleibt optional (leerer String).
 */
export function DateRangePicker({
  id,
  label,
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
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
  validate?: Validator;
  fieldClassName?: string;
  required?: boolean;
  disabled?: boolean;
  openAt?: OpenAt;
}) {
  const [open, setOpen] = useState(false);
  const start = parseValue(value.start);
  const end = parseValue(value.end);

  function triggerLabel() {
    if (!start) return "Zeitraum wählen";
    if (!end) return formatDatePlain(value.start);
    return `${formatDatePlain(value.start)} – ${formatDatePlain(value.end)}`;
  }

  return (
    <DatePickerField
      id={id}
      label={label}
      fieldClassName={fieldClassName}
      required={required}
      disabled={disabled}
      open={open}
      onOpenChange={setOpen}
      text={triggerLabel()}
      isEmpty={!start}
    >
      <DateRangePickerPanel
        start={start}
        end={end}
        validate={validate}
        openAt={openAt}
        onChange={(nextStart, nextEnd) =>
          onChange({
            start: formatValue(nextStart),
            end: formatValue(nextEnd),
          })
        }
        onCommit={() => setOpen(false)}
      />
    </DatePickerField>
  );
}
