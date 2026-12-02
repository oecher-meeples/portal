"use client";

import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type CycleState = { value: string; label: string };

/**
 * Knopf, der bei jedem Klick zum nächsten Zustand springt und nach dem letzten
 * wieder zum ersten („alle“). Fachfrei — der erste Zustand gilt als
 * „unbegrenzt“ und wird ohne Hervorhebung gezeigt.
 */
export function CycleButton({
  label,
  states,
  value,
  onChange,
}: {
  label: string;
  states: readonly CycleState[];
  value: string;
  onChange: (value: string) => void;
}) {
  const index = Math.max(
    0,
    states.findIndex((state) => state.value === value),
  );
  const active = index > 0;
  const current = states[index]!;

  return (
    <button
      type="button"
      onClick={() => onChange(states[(index + 1) % states.length]!.value)}
      aria-label={`${label}: ${current.label}. Klicken zum Weiterschalten.`}
      className={cn(
        "flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left text-sm transition-colors",
        active
          ? "border-primary bg-primary/10"
          : "hover:border-primary/60 bg-background",
      )}
    >
      <span>{label}</span>
      <span
        className={cn(
          "whitespace-nowrap",
          active ? "text-primary font-semibold" : "text-muted-foreground",
        )}
      >
        {current.label}
      </span>
      <RefreshCw className="text-muted-foreground size-3 shrink-0" />
    </button>
  );
}
