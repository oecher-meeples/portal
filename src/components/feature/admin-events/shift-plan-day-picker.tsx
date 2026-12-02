"use client";

import { DayFillPill } from "@/components/entities/day-fill-pill";
import type { DayFill } from "@/lib/events/shift-day-fill";
import { PillToggle } from "@/components/ui/pill-toggle";
import { formatWeekdayDayMonth } from "@/lib/utils/format";

/** Tag-Auswahl des Schichtplans (#915): „Freitag, den 04.12.“ als Pill-Leiste,
 * bei Platzmangel ein Dropdown; bleibt beim Scrollen oben kleben. */
export function ShiftPlanDayPicker({
  days,
  selectedDayId,
  onChange,
  fillByDayId,
}: {
  days: { id: string; date: string }[];
  selectedDayId: string;
  onChange: (dayId: string) => void;
  /** Besetzungsgrad je Tag (#922); fehlender Eintrag = keine Pille. */
  fillByDayId?: Record<string, DayFill | null>;
}) {
  return (
    <div className="bg-background sticky top-0 z-30 py-1">
      <PillToggle
        overflow="dropdown"
        ariaLabel="Tag auswählen"
        value={selectedDayId}
        onChange={onChange}
        options={days.map((day) => ({
          value: day.id,
          label: formatWeekdayDayMonth(day.date),
          trailing: fillByDayId ? (
            <DayFillPill fill={fillByDayId[day.id] ?? null} />
          ) : undefined,
        }))}
      />
    </div>
  );
}
