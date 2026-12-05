"use client";

import { useState } from "react";
import { ShiftPlanDayGrid } from "@/components/feature/event-betrieb/shift-plan-day-grid";
import { ShiftPlanListRoles } from "@/components/feature/event-betrieb/shift-plan-list-roles";
import { NativeSelect } from "@/components/ui/native-select";
import type { ShiftPlanView } from "@/lib/events/shift-plan-view";
import { formatWeekdayDayMonth } from "@/lib/utils/format";

/** Schichtplan-Tab (#1032): der Plan eines Tages nur zur Ansicht. */
export function ShiftPlanTab({ days, helpers, defaultDayId }: ShiftPlanView) {
  const [dayId, setDayId] = useState(defaultDayId);
  const day = days.find((entry) => entry.dayId === dayId) ?? days[0];

  if (!day) {
    return (
      <p className="text-muted-foreground text-sm">
        Für dieses Event sind noch keine Schichten angelegt.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <NativeSelect
          aria-label="Tag wählen"
          value={day.dayId}
          onChange={(event) => setDayId(event.target.value)}
        >
          {days.map((entry) => (
            <option key={entry.dayId} value={entry.dayId}>
              {formatWeekdayDayMonth(entry.date)}
            </option>
          ))}
        </NativeSelect>
        <p className="text-muted-foreground text-xs">
          „Du“ = deine Schicht · gestrichelt und „offen“ = noch nicht bestätigt
        </p>
      </div>
      {day.columns.length > 0 && (
        <ShiftPlanDayGrid day={day} helpers={helpers} />
      )}
      <ShiftPlanListRoles lists={day.lists} helpers={helpers} />
    </div>
  );
}
