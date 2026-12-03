"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import type { Validator } from "@/components/ui/constraints";
import {
  MONTH_NAMES,
  WEEKDAY_LABELS,
  YEARS_PER_RANGE,
  NavRow,
  OptionGrid,
  daysInMonth,
  mondayFirstWeekday,
  viewForOpenAt,
  type View,
  type SelectedDate,
  type OpenAt,
} from "@/components/ui/date-picker-shared";

type CalendarDate = NonNullable<SelectedDate>;

/** Dreistufiger Kalender (Jahr → Monat → Tag) für `DatePicker` und
 * `DateRangePicker`. Der Ansichtszustand bleibt beim Wechsel zwischen den
 * drei Ansichten erhalten, nichts wird zurückgesetzt. Welche Tage ausgewählt
 * sind und was ein Klick bewirkt, bestimmt der Aufrufer. */
export function CalendarPanel({
  anchor,
  openAt,
  validate,
  isSelected,
  isInRange,
  onPickDay,
  hint,
  footer,
}: {
  /** Belegt Jahr, Monat und Jahres-Range beim Öffnen vor. */
  anchor: SelectedDate;
  openAt: OpenAt;
  /** Live-Review F4 — ohne `validate` ist kein Tag gesperrt. */
  validate?: Validator;
  isSelected: (date: CalendarDate) => boolean;
  /** Tage zwischen Beginn und Ende eines Bereichs, dezent hinterlegt. */
  isInRange?: (date: CalendarDate) => boolean;
  onPickDay: (date: CalendarDate) => void;
  /** Zeile über den Wochentagen (nur Tagesansicht). */
  hint?: ReactNode;
  /** Zeile unter den Tagen (nur Tagesansicht). */
  footer?: ReactNode;
}) {
  const today = new Date();
  // Startansicht ist standardmäßig 'year' (Live-Review F3, nachträgliche
  // Klarstellung) — auch mit vorhandenem `anchor` nicht direkt in
  // Monats-/Tagesansicht springen. Aufrufer können das per `openAt`
  // überschreiben (z. B. LFG-Dialog: Termine liegen immer nahe der
  // Gegenwart, Jahresauswahl ist dort unnötiger Zwischenschritt).
  // `year`/`month`/`yearRangeStart` werden unabhängig davon sinnvoll aus
  // `anchor` vorbelegt, damit die Jahres-Range das ausgewählte Jahr enthält
  // und hervorgehoben ist.
  const [view, setView] = useState<View>(viewForOpenAt(openAt));
  const [year, setYear] = useState(anchor?.year ?? today.getFullYear());
  const [month, setMonth] = useState(anchor?.month ?? today.getMonth());
  const [yearRangeStart, setYearRangeStart] = useState(
    (anchor?.year ?? today.getFullYear()) - (YEARS_PER_RANGE - 1),
  );

  if (view === "year") {
    const years = Array.from(
      { length: YEARS_PER_RANGE },
      (_, i) => yearRangeStart + i,
    );
    return (
      <div className="flex w-72 flex-col gap-3 p-3">
        <NavRow
          onPrev={() => setYearRangeStart((y) => y - YEARS_PER_RANGE)}
          onNext={() => setYearRangeStart((y) => y + YEARS_PER_RANGE)}
          prevLabel="25 Jahre zurück"
          nextLabel="25 Jahre vor"
        >
          <span className="text-sm font-medium">
            {years[0]}–{years[years.length - 1]}
          </span>
        </NavRow>
        <OptionGrid
          options={years}
          isSelected={(y) => y === year}
          label={(y) => String(y)}
          onSelect={(y) => {
            setYear(y);
            setView("month");
          }}
          gridColsClassName="sm:grid-cols-5"
        />
      </div>
    );
  }

  if (view === "month") {
    const months = MONTH_NAMES.map((_, index) => index);
    return (
      <div className="flex w-72 flex-col gap-3 p-3">
        <NavRow
          onPrev={() => setYear((y) => y - 1)}
          onNext={() => setYear((y) => y + 1)}
          prevLabel="Ein Jahr zurück"
          nextLabel="Ein Jahr vor"
        >
          <button
            type="button"
            onClick={() => setView("year")}
            className="hover:bg-muted rounded-md px-2 py-1 text-sm font-medium"
          >
            {year}
          </button>
        </NavRow>
        <OptionGrid
          options={months}
          isSelected={(m) => m === month}
          label={(m) => MONTH_NAMES[m].slice(0, 3)}
          onSelect={(m) => {
            setMonth(m);
            setView("day");
          }}
          gridColsClassName="sm:grid-cols-3"
        />
      </div>
    );
  }

  // view === "day"
  const leadingBlanks = mondayFirstWeekday(year, month);
  const totalDays = daysInMonth(year, month);
  const cells: (number | null)[] = [
    ...Array<null>(leadingBlanks).fill(null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];
  const isToday = (day: number) =>
    year === today.getFullYear() &&
    month === today.getMonth() &&
    day === today.getDate();

  return (
    <div className="flex w-72 flex-col gap-3 p-3">
      <NavRow
        onPrev={() => {
          if (month === 0) {
            setMonth(11);
            setYear((y) => y - 1);
          } else {
            setMonth((m) => m - 1);
          }
        }}
        onNext={() => {
          if (month === 11) {
            setMonth(0);
            setYear((y) => y + 1);
          } else {
            setMonth((m) => m + 1);
          }
        }}
        prevLabel="Einen Monat zurück"
        nextLabel="Einen Monat vor"
      >
        <div className="flex items-center gap-1 text-sm font-medium">
          <button
            type="button"
            onClick={() => setView("month")}
            className="hover:bg-muted rounded-md px-2 py-1"
          >
            {MONTH_NAMES[month]}
          </button>
          <button
            type="button"
            onClick={() => setView("year")}
            className="hover:bg-muted rounded-md px-2 py-1"
          >
            {year}
          </button>
        </div>
      </NavRow>
      {hint}
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_LABELS.map((weekday) => (
          <span
            key={weekday}
            className="text-muted-foreground text-xs font-medium"
          >
            {weekday}
          </span>
        ))}
        {cells.map((day, index) => {
          if (day === null) return <span key={`blank-${index}`} />;
          const date = { year, month, day };
          const result = validate?.(new Date(year, month, day));
          const disabledReason =
            result && !result.valid ? result.reason : undefined;
          const disabled = disabledReason !== undefined;
          const selected = isSelected(date);
          return (
            <button
              key={day}
              type="button"
              disabled={disabled}
              title={disabledReason}
              onClick={() => onPickDay(date)}
              aria-pressed={selected}
              className={cn(
                "flex h-9 items-center justify-center rounded-md text-sm",
                disabled
                  ? "text-muted-foreground/50 cursor-not-allowed"
                  : selected
                    ? "bg-primary text-primary-foreground"
                    : isInRange?.(date)
                      ? "bg-primary/15"
                      : isToday(day)
                        ? "ring-ring ring-1"
                        : "hover:bg-muted",
              )}
            >
              {day}
            </button>
          );
        })}
      </div>
      {footer}
    </div>
  );
}
