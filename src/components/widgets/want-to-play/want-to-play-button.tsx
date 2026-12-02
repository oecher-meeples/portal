"use client";

import { Minus, Plus } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Explained } from "@/components/ui/explained";
import { setWantToPlayMarkAction } from "@/components/widgets/want-to-play/want-to-play-actions";

/** Button in der „möchten das spielen"-Karte (#632-Folge): setzt bzw.
 * entfernt die eigene Markierung. `compact` (#929, LFG-Tab) zeigt nur „+“/„−“
 * mit Erklärung per `<Explained>` (Tooltip bzw. Longpress). */
export function WantToPlayButton({
  boardGameId,
  marked,
  compact = false,
}: {
  boardGameId: string;
  marked: boolean;
  compact?: boolean;
}) {
  const action = () => setWantToPlayMarkAction(boardGameId, !marked);

  if (compact) {
    const label = marked
      ? "Doch nicht mehr spielen"
      : "Das will ich auch spielen";
    return (
      <Explained text={label}>
        <ActionButton
          refresh
          variant={marked ? "outline" : "default"}
          size="icon-sm"
          aria-label={label}
          action={action}
        >
          {marked ? <Minus className="size-4" /> : <Plus className="size-4" />}
        </ActionButton>
      </Explained>
    );
  }

  return (
    <ActionButton
      refresh
      variant={marked ? "outline" : "default"}
      size="sm"
      pendingLabel="Speichere…"
      action={action}
    >
      {marked ? "Doch nicht mehr" : "Ich will das auch spielen"}
    </ActionButton>
  );
}
