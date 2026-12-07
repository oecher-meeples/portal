"use client";

import { useEffect, useState } from "react";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import {
  HoldingTargetPicker,
  unitTargets,
  type HoldingTarget,
} from "@/components/widgets/game-holding/holding-target-picker";
import { scanListUnits } from "@/lib/ludothek/holding-actions";

export type LocationPlacement = { unitId: string } | { self: true };

/**
 * Optionaler Standort für das erste Exemplar eines neuen Titels (#121/#122).
 * Seit #1121 derselbe Picker wie beim Umlagern eines Exemplars: Vorschläge
 * mit vollem Pfad, „Aliase laden“ und Scanner. Dazu „Mir zuweisen“. Ein
 * unbekannter Code legt hier keine Einheit an. Etwas hier zu wählen heißt,
 * dass `createBoardGame` „Unsortiert“ überspringt.
 */
export function CreateBoardGameLocationField({
  onResolved,
}: {
  onResolved: (placement: LocationPlacement | null) => void;
}) {
  const [targets, setTargets] = useState<HoldingTarget[]>([]);
  const [unitId, setUnitId] = useState<string | null>(null);
  const [self, setSelf] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void scanListUnits().then((units) => {
      if (!cancelled) setTargets(unitTargets(units));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Field label="Standort (optional)" htmlFor="game-location">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <HoldingTargetPicker
            targets={targets}
            value={unitId}
            placeholder="Einheit suchen oder scannen …"
            onPick={(id) => {
              setUnitId(id);
              setSelf(false);
              onResolved(id ? { unitId: id } : null);
            }}
          />
        </div>
        <Button
          type="button"
          variant={self ? "default" : "outline"}
          onClick={() => {
            setUnitId(null);
            setSelf(true);
            onResolved({ self: true });
          }}
        >
          Mir zuweisen
        </Button>
      </div>
      {self && (
        <p className="text-muted-foreground text-xs">Standort: bei dir</p>
      )}
    </Field>
  );
}
