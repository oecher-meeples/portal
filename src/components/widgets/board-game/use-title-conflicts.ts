"use client";

import { useState } from "react";
import { normaliseEan } from "@/lib/inventory/ean";
import { parseBggId } from "@/lib/ludothek/bgg-id";
import { updateBoardGame } from "@/lib/ludothek/board-games";
import type { BoardGameTitleInput } from "@/lib/ludothek/board-games";
import type {
  OwnerChange,
  TitleConflict,
} from "@/lib/ludothek/title-conflicts";
import type { BoardGameFormValues } from "@/components/widgets/board-game/board-game-form-values";

export type TitleConflictWinner = "current" | "owner";

/** Der Gewinner stand fest, bevor gespeichert wird: nimmt der eigene Titel
 * nicht mehr den strittigen Wert, darf der Besitzer ihn nicht verlieren. */
function stillWanted(input: BoardGameTitleInput, change: OwnerChange) {
  return change.field === "bggId"
    ? String(input.bggId) === change.value
    : (input.eans ?? []).map(normaliseEan).includes(change.value);
}

/** Speichern eines Titels samt Kollisionsentscheidung für BGG-ID und EAN —
 * von beiden Bearbeiten-Dialogen geteilt. */
export function useTitleConflicts({
  boardGameId,
  form,
  onChange,
}: {
  boardGameId: string;
  form: BoardGameFormValues;
  onChange: (patch: Partial<BoardGameFormValues>) => void;
}) {
  const [conflicts, setConflicts] = useState<TitleConflict[]>([]);
  const [ownerChanges, setOwnerChanges] = useState<OwnerChange[]>([]);

  async function save(input: BoardGameTitleInput) {
    const result = await updateBoardGame(
      boardGameId,
      input,
      ownerChanges.filter((change) => stillWanted(input, change)),
    );
    if (result && "conflicts" in result && result.conflicts) {
      setConflicts(result.conflicts);
      return {
        error:
          "Noch nichts gespeichert. Nach der Entscheidung erneut auf „Speichern“ klicken.",
      };
    }
    return result;
  }

  /** `replacement` ist der korrigierte Wert des Verlierers, `null` entfernt ihn. */
  function resolve(winner: TitleConflictWinner, replacement: string | null) {
    const [conflict, ...rest] = conflicts;
    if (!conflict) return;
    const { field, value } = conflict;

    if (winner === "current") {
      setOwnerChanges((prev) => [
        ...prev,
        { ownerId: conflict.owner.id, field, value, replacement },
      ]);
    } else if (field === "bggId") {
      onChange({
        bggId: replacement ? String(parseBggId(replacement)) : "",
      });
    } else {
      onChange({
        eans: form.eans.flatMap((ean) => {
          if (normaliseEan(ean) !== value) return [ean];
          return replacement ? [normaliseEan(replacement)] : [];
        }),
      });
    }
    setConflicts(rest);
  }

  function reset() {
    setConflicts([]);
    setOwnerChanges([]);
  }

  return { conflict: conflicts[0] ?? null, save, resolve, reset };
}
