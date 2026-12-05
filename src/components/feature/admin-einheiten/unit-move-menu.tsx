"use client";

import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IdCombobox } from "@/components/ui/id-combobox";
import {
  moveUnitContents,
  setUnitParent,
} from "@/components/feature/admin-einheiten/actions";
import {
  unitMoveTargets,
  type UnitMoveOption,
} from "@/lib/ludothek/unit-chain";

/** Auswahlwert für „aus der übergeordneten Einheit herausnehmen“. */
const TOP_LEVEL = "top-level";

type Mode = "unit" | "contents";

/** „…“-Menü zum schnellen Umlagern (#1031): die Einheit selbst in eine andere
 * stellen, oder nur ihren Inhalt in eine andere räumen. */
export function UnitMoveMenu({
  unitId,
  units,
  gameCount,
}: {
  unitId: string;
  /** Alle Einheiten, daraus ergeben sich Ziele und Untereinheiten. */
  units: UnitMoveOption[];
  gameCount: number;
}) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [targetId, setTargetId] = useState<string | null>(null);

  const unit = units.find((candidate) => candidate.id === unitId);
  if (!unit) return null;
  const childCount = units.filter(
    (candidate) => candidate.parentUnitId === unitId && !candidate.retired,
  ).length;
  const targets = unitMoveTargets(unitId, units);

  function close() {
    setMode(null);
    setTargetId(null);
  }

  const dialogProps = {
    open: true,
    onOpenChange: (open: boolean) => {
      if (!open) close();
    },
    onReset: close,
    canSubmit: targetId !== null,
    submitLabel: "Umlagern",
    pendingLabel: "Lagere um…",
    refresh: true,
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="outline" size="icon-sm">
              <MoreHorizontal className="size-4" />
              <span className="sr-only">Umlagern: {unit.code}</span>
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-auto">
          <DropdownMenuItem onClick={() => setMode("unit")}>
            Einheit verschieben …
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={gameCount + childCount === 0}
            onClick={() => setMode("contents")}
          >
            Nur Inhalt umlagern …
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {mode === "unit" && (
        <ActionDialog
          {...dialogProps}
          title={`${unit.code} verschieben`}
          description="Die Einheit wird samt Inhalt IN die gewählte Einheit gestellt."
          action={() =>
            setUnitParent(unitId, targetId === TOP_LEVEL ? null : targetId)
          }
        >
          <IdCombobox
            options={[
              ...(unit.parentUnitId
                ? [{ id: TOP_LEVEL, label: "Keine übergeordnete Einheit" }]
                : []),
              ...targets.filter((target) => target.id !== unit.parentUnitId),
            ]}
            value={targetId}
            onValueChange={setTargetId}
            placeholder="Ziel suchen …"
          />
        </ActionDialog>
      )}

      {mode === "contents" && (
        <ActionDialog
          {...dialogProps}
          title={`Inhalt von ${unit.code} umlagern`}
          description={`Spiele: ${gameCount}, Untereinheiten: ${childCount}. Nur der Inhalt wandert, ${unit.code} bleibt, wo sie ist.`}
          action={() => moveUnitContents(unitId, targetId!)}
        >
          <IdCombobox
            options={targets}
            value={targetId}
            onValueChange={setTargetId}
            placeholder="Ziel suchen …"
          />
        </ActionDialog>
      )}
    </>
  );
}
