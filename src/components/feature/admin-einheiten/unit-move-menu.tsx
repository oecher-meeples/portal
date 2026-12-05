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
import { IdCombobox, type IdOption } from "@/components/ui/id-combobox";
import {
  moveAllUnitGames,
  moveUnitContents,
  previewUnitTreeMove,
  setUnitParent,
} from "@/components/feature/admin-einheiten/actions";
import {
  unitMoveTargets,
  type UnitMoveOption,
} from "@/lib/ludothek/unit-chain";

/** Auswahlwert für „aus der übergeordneten Einheit herausnehmen“. */
const TOP_LEVEL = "top-level";

type Mode = "unit" | "contents" | "all-games";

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
      />
    </ActionDialog>
  );
}

/** „…“-Menü zum schnellen Umlagern (#1031): die Einheit selbst in eine andere
 * stellen, nur ihren Inhalt in eine andere räumen oder alle Spiele darunter. */
export function UnitMoveMenu({
  unitId,
  units,
  eventTargets,
  gameCount,
}: {
  unitId: string;
  /** Alle Einheiten, daraus ergeben sich Ziele und Untereinheiten. */
  units: UnitMoveOption[];
  /** Event-Einheiten — Ziel nur für „Alle Spiele“. */
  eventTargets: IdOption[];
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
          <DropdownMenuItem
            disabled={gameCount + childCount === 0}
            onClick={() => setMode("all-games")}
          >
            Alle Spiele umlagern (inkl. Unterebenen) …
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

      {mode === "all-games" && (
        <AllGamesDialog
          unit={unit}
          targets={[...eventTargets, ...targets]}
          onClose={close}
        />
      )}
    </>
  );
}
