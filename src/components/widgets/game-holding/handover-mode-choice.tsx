"use client";

import { useId } from "react";
import {
  HANDOVER_MODE_LABELS,
  HANDOVER_MODES,
  type HandoverMode,
} from "@/lib/ludothek/handover-mode";
import { cn } from "@/lib/utils/cn";

/**
 * Die Wahl „Zum Ausleihen" / „Zur Weitergabe" (#852) — der eine Baustein für
 * Dialoge, Panel und Scanner-Serien. Ohne Vorauswahl; die gewählte Option ist
 * umrandet statt gefüllt, damit sie nicht wie ein Absende-Button aussieht.
 */
export function HandoverModeChoice({
  value,
  onChange,
  descriptions,
}: {
  value: HandoverMode | null;
  onChange: (mode: HandoverMode) => void;
  descriptions: Record<HandoverMode, string>;
}) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="sr-only">Ausleihe oder Weitergabe</legend>
      {HANDOVER_MODES.map((mode) => (
        <label
          key={mode}
          className={cn(
            "flex cursor-pointer items-start gap-2 rounded-md border p-3 text-sm",
            value === mode && "border-foreground bg-muted/60",
          )}
        >
          <input
            type="radio"
            name={name}
            value={mode}
            checked={value === mode}
            onChange={() => onChange(mode)}
            className="mt-1 shrink-0"
          />
          <span className="flex flex-col">
            <span className="font-medium">{HANDOVER_MODE_LABELS[mode]}</span>
            <span className="text-muted-foreground">{descriptions[mode]}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
