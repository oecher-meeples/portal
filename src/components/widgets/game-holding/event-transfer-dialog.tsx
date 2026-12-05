"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import {
  addCopyToEventAction,
  listEventAddTargetsAction,
  listEventRemoveTargetsAction,
  removeCopyFromEventAction,
} from "@/lib/events/event-copy-transfer-actions";
import type { EventTargetUnit } from "@/lib/events/event-copy-transfer";
import {
  copyActionLabel,
  type CopyEventState,
} from "@/lib/ludothek/copy-actions";
import { withCopyLabel } from "@/lib/ludothek/copy-label";

/**
 * Zum Event hinzufügen bzw. vom Event entfernen (#1045): Zieleinheit per
 * Dropdown. Beim Hinzufügen entfällt die Auswahl, wenn das Event nur eine
 * Einheit hat; beim Entfernen ist „Unsortiert“ vorausgewählt.
 */
export function EventTransferDialog({
  action,
  event,
  gameCopyId,
  copyLabel,
  open,
  onOpenChange,
}: {
  action: "event-add" | "event-remove";
  event: CopyEventState;
  gameCopyId: string;
  copyLabel?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const adding = action === "event-add";
  const [targets, setTargets] = useState<EventTargetUnit[] | null>(null);
  const [selected, setSelected] = useState("");
  const onlyTarget = adding && targets?.length === 1 ? targets[0] : null;

  async function load() {
    if (adding) {
      const units = await listEventAddTargetsAction(event.eventId);
      setTargets(units);
      setSelected(units[0]?.id ?? "");
      return;
    }
    const result = await listEventRemoveTargetsAction(event.eventId);
    setTargets(result.targets);
    setSelected(result.defaultUnitId);
  }

  return (
    <ActionDialog
      refresh
      open={open}
      onOpenChange={onOpenChange}
      onOpen={load}
      title={withCopyLabel(copyActionLabel(action, { event }), copyLabel)}
      description={
        onlyTarget
          ? `Das Spiel kommt nach „${onlyTarget.label}“.`
          : adding
            ? "Wähle die Einheit beim Event."
            : `Wohin kommt das Spiel nach „${event.title}“?`
      }
      submitLabel={adding ? "Hinzufügen" : "Entfernen"}
      canSubmit={selected !== ""}
      action={() =>
        adding
          ? addCopyToEventAction(event.eventId, gameCopyId, selected)
          : removeCopyFromEventAction(event.eventId, gameCopyId, selected)
      }
    >
      {!targets && <p className="text-muted-foreground text-sm">Lade …</p>}
      {targets && !onlyTarget && (
        <Field htmlFor="event-transfer-unit" label="Ziel-Einheit">
          <NativeSelect
            id="event-transfer-unit"
            size="md"
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            {targets.map((target) => (
              <option key={target.id} value={target.id}>
                {target.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}
    </ActionDialog>
  );
}
