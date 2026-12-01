"use client";

import { Fragment } from "react";
import type { LucideIcon } from "lucide-react";
import { Explained } from "@/components/ui/explained";
import { cn } from "@/lib/utils/cn";

export type PillOption<T extends string> = {
  label: string;
  value: T;
  icon?: LucideIcon;
  /** Erklärung per Tooltip bzw. Longpress (#853). */
  description?: string;
};

export function PillToggle<T extends string>({
  options,
  value,
  onChange,
  compact = false,
  disabled,
  ariaLabel,
}: {
  options: PillOption<T>[];
  /** `null`: keine Option aktiv. */
  value: T | null;
  /** Wird auch für die bereits aktive Option aufgerufen (Aufrufer kann
   * z. B. erneutes Klicken als Abwählen deuten). */
  onChange: (value: T) => void;
  disabled?: boolean;
  ariaLabel?: string;
  /** Text/Padding schrumpfen stufenlos per `clamp()` (fester Min/Max-Rahmen)
   * statt fixer Größe — für Stellen mit potenziell knappem Platz (z. B.
   * `PreviewTierSwitcher` im Header). Icon-Größe bleibt davon unberührt. */
  compact?: boolean;
}) {
  return (
    <div
      role={ariaLabel ? "group" : undefined}
      aria-label={ariaLabel}
      className={cn(
        // Radius 1.25 rem statt `rounded-full`: einzeilig identisch (halbe
        // Höhe), bricht die Pill-Reihe um (z. B. 5 Scanner-Modi auf < sm),
        // wird daraus ein abgerundetes Rechteck statt eines Ovals, an dessen
        // Rundung die Pills hinausragen.
        "bg-muted/40 flex w-fit shrink-0 flex-wrap gap-1 rounded-[1.25rem] border p-1",
        compact ? "text-[clamp(0.6875rem,1.4vw,0.875rem)]" : "text-sm",
      )}
    >
      {options.map((option) => {
        const button = (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex items-center gap-1.5 rounded-full font-medium transition-colors",
              compact
                ? "px-[clamp(0.5rem,1.2vw,0.75rem)] py-[clamp(0.125rem,0.4vw,0.25rem)]"
                : "px-3 py-1",
              value === option.value
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.icon && <option.icon className="size-3.5 shrink-0" />}
            {option.label}
          </button>
        );
        return option.description ? (
          <Explained key={option.value} text={option.description}>
            {button}
          </Explained>
        ) : (
          <Fragment key={option.value}>{button}</Fragment>
        );
      })}
    </div>
  );
}
