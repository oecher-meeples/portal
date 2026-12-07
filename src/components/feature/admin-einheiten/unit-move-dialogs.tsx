"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { IdCombobox, type IdOption } from "@/components/ui/id-combobox";
import {
  moveAllUnitGames,
  moveUnitContents,
  previewUnitTreeMove,
  setUnitParent,
} from "@/components/feature/admin-einheiten/actions";
import type { UnitMoveOption } from "@/lib/ludothek/unit-chain";
import {
  UNIT_COMBOBOX_SEARCH,
  unitMoveTargets,
} from "@/lib/ludothek/unit-suggestions";

/** Auswahlwert für „aus der übergeordneten Einheit herausnehmen“. */
const TOP_LEVEL = "top-level";

export type UnitMoveMode = "unit" | "contents" | "all-games";

type Preview = Awaited<ReturnType<typeof previewUnitTreeMove>>;

/** Alle Spiele samt Unterebenen umlagern; zeigt vorab, was gebucht wird. */
function AllGamesDialog({
  unit,
  targets,
  onClose,
}: {
  unit: UnitMoveOption;
  targets: IdOption[];
  onClose: () => void;
}) {
  const [targetId, setTargetId] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);

  return (
    <ActionDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      onOpen={async () => setPreview(await previewUnitTreeMove(unit.id))}
      onReset={onClose}
      canSubmit={targetId !== null && (preview?.movableCount ?? 0) > 0}
      submitLabel="Umlagern"
      pendingLabel="Lagere um…"
      refresh
      title={`Alle Spiele aus ${unit.code} umlagern`}
      description="Alle Spiele aus dieser Einheit und ihren Unterebenen. Regale und Boxen bleiben stehen."
      action={() => moveAllUnitGames(unit.id, targetId!)}
    >
      <p className="text-sm">
        {preview ? `Betroffene Spiele: ${preview.movableCount}` : "Zähle…"}
      </p>
      {preview && preview.skipped.length > 0 && (
        <div className="text-muted-foreground max-h-32 overflow-y-auto text-sm">
          <p>Bleiben liegen:</p>
          <ul className="list-disc pl-5">
            {preview.skipped.map((game) => (
              <li key={game.gameCopyId}>
                {game.title}
                {game.inventoryNumber !== null &&
                  ` (Inv.-Nr. ${game.inventoryNumber})`}
                : {game.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      <IdCombobox
        options={targets}
        value={targetId}
        onValueChange={setTargetId}
        placeholder="Ziel suchen …"
        {...UNIT_COMBOBOX_SEARCH}
      />
    </ActionDialog>
  );
}

/** Die drei Umlager-Dialoge (#1031): die Einheit selbst in eine andere stellen,
 * nur ihren Inhalt räumen oder alle Spiele darunter umbuchen. */
export function UnitMoveDialogs({
  mode,
  unitId,
  units,
  eventTargets,
  gameCount,
  onClose,
}: {
  mode: UnitMoveMode;
  unitId: string;
  /** Alle Einheiten, daraus ergeben sich Ziele und Untereinheiten. */
  units: UnitMoveOption[];
  /** Event-Einheiten — Ziel nur für „Alle Spiele“. */
  eventTargets: IdOption[];
  gameCount: number;
  onClose: () => void;
}) {
  const [targetId, setTargetId] = useState<string | null>(null);

  const unit = units.find((candidate) => candidate.id === unitId);
  if (!unit) return null;
  const childCount = countChildUnits(unitId, units);
  const unitTargets = unitMoveTargets(unitId, units);
  // „Nur Inhalt“ nimmt Untereinheiten und Spiele mit (#1113).
  const contentTargets = unitMoveTargets(unitId, units, {
    units: childCount > 0,
    games: gameCount > 0,
  });
  const gameTargets = unitMoveTargets(unitId, units, {
    units: false,
    games: true,
  });

  const dialogProps = {
    open: true,
    onOpenChange: (open: boolean) => {
      if (!open) onClose();
    },
    onReset: onClose,
    canSubmit: targetId !== null,
    submitLabel: "Umlagern",
    pendingLabel: "Lagere um…",
    refresh: true,
  };

  return (
    <>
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
              ...unitTargets.filter(
                (target) => target.id !== unit.parentUnitId,
              ),
            ]}
            value={targetId}
            onValueChange={setTargetId}
            placeholder="Ziel suchen …"
            {...UNIT_COMBOBOX_SEARCH}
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
            options={contentTargets}
            value={targetId}
            onValueChange={setTargetId}
            placeholder="Ziel suchen …"
            {...UNIT_COMBOBOX_SEARCH}
          />
        </ActionDialog>
      )}

      {mode === "all-games" && (
        <AllGamesDialog
          unit={unit}
          targets={[...eventTargets, ...gameTargets]}
          onClose={onClose}
        />
      )}
    </>
  );
}

export function countChildUnits(unitId: string, units: UnitMoveOption[]) {
  return units.filter(
    (candidate) => candidate.parentUnitId === unitId && !candidate.retired,
  ).length;
}
