"use client";

import { useState } from "react";
import { Lock, MoreHorizontal } from "lucide-react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { IdOption } from "@/components/ui/id-combobox";
import { retireStorageUnit } from "@/components/feature/admin-einheiten/actions";
import {
  AssignKeeperDialog,
  type KeeperOption,
} from "@/components/feature/admin-einheiten/assign-keeper-dialog";
import {
  EditStorageUnitDialog,
  type EditableUnit,
} from "@/components/feature/admin-einheiten/edit-storage-unit-dialog";
import {
  countChildUnits,
  UnitMoveDialogs,
  type UnitMoveMode,
} from "@/components/feature/admin-einheiten/unit-move-dialogs";
import type { UnitMoveOption } from "@/lib/ludothek/unit-chain";
import { Explained } from "@/components/ui/explained";
import { UNIT_LOCKED_HINT } from "@/components/entities/unit-lock-marker";
import { PillToggle, type PillOption } from "@/components/ui/pill-toggle";
import {
  UNIT_QR_MOVE_HINT,
  UNIT_QR_VARIANT_LABELS,
  type UnitQrVariant,
} from "@/lib/inventory/unit-qr";

export type MenuUnit = EditableUnit & {
  keeperMeepleId: string | null;
  /** Wirksamer Verwahrer — eigener oder aus der Kette geerbter (#1036). */
  keeperName: string | null;
  keeperInheritedFrom: string | null;
  gameCount: number;
  /** Deinventarisierte darin — sie wandern beim Umlagern mit. */
  deinventorisedCount?: number;
  /** System-verwaltet: nur ihr Inhalt lässt sich umlagern. */
  isEvent?: boolean;
};

/** Was jedes Einheiten-Menü einer Seite gemeinsam braucht. */
export type UnitMenuContext = {
  moveOptions: UnitMoveOption[];
  /** Event-Einheiten — Ziel nur für „Alle Spiele“. */
  eventTargets: IdOption[];
  keeperOptions: KeeperOption[];
  selfMeepleId: string;
};

type OpenDialog = UnitMoveMode | "edit" | "keeper" | "retire" | "qr" | null;

const QR_VARIANTS: PillOption<UnitQrVariant>[] = [
  {
    value: "short-link",
    label: UNIT_QR_VARIANT_LABELS["short-link"],
    description:
      "Scanner-Felder lesen die Einheit, die Handykamera öffnet die Detailansicht.",
  },
  {
    value: "move",
    label: UNIT_QR_VARIANT_LABELS.move,
    description: UNIT_QR_MOVE_HINT,
  },
];

/** „QR-Code herunterladen …“ (#1101): PNG mit Label und Code. */
function UnitQrDialog({
  unit,
  onClose,
}: {
  unit: MenuUnit;
  onClose: () => void;
}) {
  const [variant, setVariant] = useState<UnitQrVariant>("short-link");
  return (
    <ActionDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`QR-Code von ${unit.code}`}
      submitLabel="Herunterladen"
      pendingLabel="Erzeuge…"
      action={async () => {
        const { downloadUnitQrPng } =
          await import("@/lib/inventory/unit-qr-export-client");
        return downloadUnitQrPng(unit, variant);
      }}
    >
      <PillToggle options={QR_VARIANTS} value={variant} onChange={setVariant} />
      <p className="text-muted-foreground text-sm">
        {variant === "move"
          ? `Öffnet „Übergeben“ mit Ziel „${unit.label}“. ${UNIT_QR_MOVE_HINT}`
          : "Short-Link der Einheit."}
      </p>
    </ActionDialog>
  );
}

/** Das „…“-Menü einer Aufbewahrungseinheit (#1040), nur mit `games:manage`. */
export function UnitActionsMenu({
  unit,
  context,
}: {
  unit: MenuUnit;
  context: UnitMenuContext;
}) {
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const close = () => setDialog(null);
  const closeOnDismiss = (open: boolean) => {
    if (!open) close();
  };
  const copyCount = unit.gameCount + (unit.deinventorisedCount ?? 0);
  const isEmpty =
    copyCount + countChildUnits(unit.id, context.moveOptions) === 0;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="outline" size="icon-sm">
              <MoreHorizontal className="size-4" />
              <span className="sr-only">Aktionen: {unit.code}</span>
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-auto">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Umlagern</DropdownMenuLabel>
            {!unit.isEvent && !unit.locked && (
              <DropdownMenuItem onClick={() => setDialog("unit")}>
                Einheit verschieben …
              </DropdownMenuItem>
            )}
            {unit.locked && (
              <Explained text={UNIT_LOCKED_HINT} className="flex">
                <DropdownMenuItem disabled className="w-full">
                  <Lock aria-hidden className="size-4" />
                  Einheit verschieben (gesperrt)
                </DropdownMenuItem>
              </Explained>
            )}
            <DropdownMenuItem
              disabled={isEmpty}
              onClick={() => setDialog("contents")}
            >
              Nur Inhalt umlagern …
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={isEmpty}
              onClick={() => setDialog("all-games")}
            >
              Alle Spiele umlagern (inkl. Unterebenen) …
            </DropdownMenuItem>
          </DropdownMenuGroup>
          {!unit.isEvent && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setDialog("edit")}>
                Bearbeiten …
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setDialog("qr")}>
                QR-Code herunterladen …
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setDialog("keeper")}>
                Verwahrer zuweisen …
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setDialog("retire")}
              >
                Stilllegen …
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Dialoge außerhalb des Menüs: dessen Tippsuche fängt sonst Tasten ab. */}
      {(dialog === "unit" ||
        dialog === "contents" ||
        dialog === "all-games") && (
        <UnitMoveDialogs
          mode={dialog}
          unitId={unit.id}
          units={context.moveOptions}
          eventTargets={context.eventTargets}
          gameCount={copyCount}
          onClose={close}
        />
      )}
      {dialog === "qr" && <UnitQrDialog unit={unit} onClose={close} />}
      {dialog === "edit" && (
        <EditStorageUnitDialog unit={unit} onClose={close} />
      )}
      {dialog === "keeper" && (
        <AssignKeeperDialog
          open
          onOpenChange={closeOnDismiss}
          unitId={unit.id}
          currentKeeperId={unit.keeperMeepleId}
          currentKeeperName={unit.keeperName}
          inheritedFrom={unit.keeperInheritedFrom}
          isAdmin
          keeperOptions={context.keeperOptions}
          selfMeepleId={context.selfMeepleId}
        />
      )}
      {dialog === "retire" && (
        <ActionDialog
          open
          onOpenChange={closeOnDismiss}
          title={`${unit.code} stilllegen`}
          description="Nur eine leere Einheit lässt sich stilllegen. Sie nimmt danach nichts mehr auf."
          submitLabel="Stilllegen"
          submitVariant="destructive"
          refresh
          action={() => retireStorageUnit(unit.id)}
        />
      )}
    </>
  );
}
