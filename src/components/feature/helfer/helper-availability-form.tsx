"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RangeSlider } from "@/components/ui/range-slider";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/components/ui/use-action";
import {
  setOwnHelperAvailability,
  clearOwnHelperAvailability,
} from "@/components/feature/helfer/availability-actions";
import { AVAILABILITY_COMMENT_MAX_LENGTH } from "@/lib/events/helper-availability-comment";
import { isAvailabilityTooShort } from "@/lib/events/helfer-days";
import { formatTimePlain, formatWeekdayDate } from "@/lib/utils/format";
import {
  combineDateAndMinutes,
  formatMinutesAsTime,
  minutesSinceMidnight,
} from "@/lib/utils/time-of-day";

export type HelperRoleOption = { id: string; name: string };

export type EventDayOption = {
  id: string;
  date: string;
  /** Öffnungszeit des Tages (#811), `null` ohne Angabe. */
  opensAt: string | null;
  closesAt: string | null;
  /** Verfügbarkeit nur innerhalb der Öffnungszeit ±1 h (#932; ohne
   * Öffnungszeit: Schichtzeiten, #674) meldbar, in Minuten seit Mitternacht. */
  minMinutes: number;
  maxMinutes: number;
};

export type OwnAvailability = {
  startsAt: string;
  endsAt: string;
  roleIds: string[];
  comment: string | null;
};

/** Pro Event-Tag: Verfügbarkeitsfenster (00:00–24:00-Regler) + Rollen-
 * Mehrfachauswahl (#156), beschränkt auf die Rollen, für die an diesem Tag
 * tatsächlich Schichten existieren — getrennt von der admin-seitigen
 * Zeitblock-Zuweisung (Schichtplan-Editor). Jede Änderung
 * wird sofort gespeichert (#674). */
export function HelperAvailabilityForm({
  day,
  dayRoles,
  own,
}: {
  day: EventDayOption;
  dayRoles: HelperRoleOption[];
  own: OwnAvailability | null;
}) {
  const [range, setRange] = useState<[number, number]>(
    own
      ? [minutesSinceMidnight(own.startsAt), minutesSinceMidnight(own.endsAt)]
      : // Default: ganzer erlaubter Bereich (#932) — gespeichert wird erst
        // beim Anhaken einer Rolle.
        [day.minMinutes, day.maxMinutes],
  );
  const [roleIds, setRoleIds] = useState<string[]>(own?.roleIds ?? []);
  const [comment, setComment] = useState(own?.comment ?? "");
  const { run, pending, error } = useAction();

  /** Speichert sofort; ohne Rolle gibt es nichts anzubieten — dann wird eine
   * bestehende Meldung zurückgezogen. */
  function persist(
    nextRange: [number, number],
    nextRoleIds: string[],
    nextComment = comment,
  ) {
    if (nextRoleIds.length === 0) {
      if (own) run(() => clearOwnHelperAvailability(day.id));
      return;
    }
    run(() =>
      setOwnHelperAvailability(
        day.id,
        combineDateAndMinutes(day.date, nextRange[0]),
        combineDateAndMinutes(day.date, nextRange[1]),
        nextRoleIds,
        nextComment,
      ),
    );
  }

  function toggleRole(roleId: string, checked: boolean) {
    const next = checked
      ? [...roleIds, roleId]
      : roleIds.filter((id) => id !== roleId);
    setRoleIds(next);
    persist(range, next);
  }

  return (
    <div className="grid grid-cols-[12rem_1fr_1fr_auto] items-center gap-4 border-b py-3 last:border-b-0">
      <span className="flex flex-col text-sm font-medium">
        {formatWeekdayDate(day.date)}
        {day.opensAt && day.closesAt && (
          <span className="text-muted-foreground text-xs font-normal">
            Geöffnet {formatTimePlain(day.opensAt)} –{" "}
            {formatTimePlain(day.closesAt)}
          </span>
        )}
      </span>
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <span className="text-muted-foreground text-xs">
            Verfügbar {formatMinutesAsTime(range[0])} –{" "}
            {formatMinutesAsTime(range[1])}
          </span>
          {isAvailabilityTooShort(range) && (
            <span
              role="status"
              className="text-xs text-amber-700 dark:text-amber-400"
            >
              Empfohlen sind mindestens 2 Stunden Verfügbarkeit.
            </span>
          )}
        </div>
        <RangeSlider
          min={day.minMinutes}
          max={day.maxMinutes}
          step={15}
          value={range}
          onValueChange={setRange}
          onValueCommitted={(next) => persist(next, roleIds)}
          getAriaLabel={(index) => (index === 0 ? "Von" : "Bis")}
        />
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {dayRoles.length === 0 ? (
          <span className="text-muted-foreground text-xs">
            Keine Schichten an diesem Tag geplant.
          </span>
        ) : (
          dayRoles.map((role) => (
            <label
              key={role.id}
              className="flex items-center gap-1.5 text-sm font-normal"
            >
              <input
                type="checkbox"
                checked={roleIds.includes(role.id)}
                disabled={pending}
                onChange={(event) => toggleRole(role.id, event.target.checked)}
              />
              {role.name}
            </label>
          ))
        )}
      </div>
      <div className="flex items-center gap-2">
        {own && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Verfügbarkeit zurückziehen"
            disabled={pending}
            onClick={() => run(() => clearOwnHelperAvailability(day.id))}
          >
            <X className="size-4" />
          </Button>
        )}
      </div>
      {roleIds.length > 0 && (
        <div className="col-span-4">
          <Textarea
            aria-label={`Kommentar für ${formatWeekdayDate(day.date)}`}
            placeholder="Kommentar (optional), z. B. „ab 13 Uhr mit Kindern“"
            rows={2}
            maxLength={AVAILABILITY_COMMENT_MAX_LENGTH}
            value={comment}
            disabled={pending}
            onChange={(event) => setComment(event.target.value)}
            onBlur={() => {
              if (comment.trim() !== (own?.comment ?? "")) {
                persist(range, roleIds, comment);
              }
            }}
          />
        </div>
      )}
      {error && (
        <span className="text-destructive col-span-4 text-xs">{error}</span>
      )}
    </div>
  );
}
