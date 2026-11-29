"use client";

import type { ExplainerExperienceLevel } from "@prisma/client";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PillToggle } from "@/components/ui/pill-toggle";
import { Tooltip } from "@/components/ui/tooltip";
import { EXPLAINER_EXPERIENCE_LEVEL_LABELS } from "@/lib/utils/format";

const LEVEL_OPTIONS = Object.entries(EXPLAINER_EXPERIENCE_LEVEL_LABELS).map(
  ([value, label]) => ({
    value: value as ExplainerExperienceLevel,
    label,
  }),
);

/**
 * Einheitliche Erfahrungsstufe-Auswahl für Erklärbären: 3-State-Pill-Toggle.
 * Erneutes Klicken der aktiven Stufe sowie der rote X-Button daneben melden
 * sich als Erklärer ab (`onRemove`).
 */
export function ExplainerLevelPicker({
  value,
  onChange,
  onRemove,
  disabled,
}: {
  value: ExplainerExperienceLevel | null;
  onChange: (level: ExplainerExperienceLevel) => void;
  onRemove: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <PillToggle
        options={LEVEL_OPTIONS}
        value={value}
        disabled={disabled}
        ariaLabel="Erfahrungsstufe"
        onChange={(level) => (level === value ? onRemove() : onChange(level))}
      />
      <Tooltip content="Als Erklärer abmelden">
        <Button
          type="button"
          variant="destructive"
          size="icon-sm"
          aria-label="Als Erklärer abmelden"
          disabled={disabled || value === null}
          onClick={onRemove}
        >
          <X className="size-4" />
        </Button>
      </Tooltip>
    </div>
  );
}
