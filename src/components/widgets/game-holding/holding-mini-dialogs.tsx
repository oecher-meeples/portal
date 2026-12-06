"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button, type buttonVariants } from "@/components/ui/button";
import type { VariantProps } from "class-variance-authority";
import {
  HoldingTargetPicker,
  meepleTargets,
  unitTargets,
  type HoldingTarget,
} from "@/components/widgets/game-holding/holding-target-picker";
import { cn } from "@/lib/utils/cn";
import {
  LoanHintDialog,
  useLoanHint,
} from "@/components/widgets/loan-hint/loan-hint-dialog";
import {
  scanGiveToMeeple,
  scanListMeeples,
  scanListUnits,
} from "@/lib/ludothek/holding-actions";
import {
  scanReceiveGame,
  scanTransferGame,
} from "@/lib/ludothek/scanner-actions";
import { COPY_ACTION_LABELS } from "@/lib/ludothek/copy-actions";
import { withCopyLabel } from "@/lib/ludothek/copy-label";
import { HandoverModeChoice } from "@/components/widgets/game-holding/handover-mode-choice";
import {
  GIVE_MODE_DESCRIPTIONS,
  RECEIVE_MODE_DESCRIPTIONS,
  type HandoverMode,
} from "@/lib/ludothek/handover-mode";

const TRIGGER_CLASS = "w-full justify-start";

/** Every mini-dialog below can also run fully controlled (Plan-Schritt 12) —
 * opened programmatically right after a Exemplar-Auswahl-Popup instead of by
 * its own trigger click. Omit both for the normal, self-triggered dialog. */
type ControlledDialogProps = {
  /** „inv-200" — zeigt, welches Exemplar gemeint ist (#849). */
  copyLabel?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/** Trigger-Button-Klasse überschreiben — Default `TRIGGER_CLASS` passt zur
 * vollen Zeilenbreite einer Dropdown-Menu-Zeile (`game-actions-menu.tsx`);
 * ein Aufrufer außerhalb dieses Kontexts (z. B. `vereinsspiele-section.tsx`,
 * mehrere Trigger nebeneinander in einer `flex`-Zeile) übergibt hier eine
 * schmalere Klasse, statt `w-full` in eine Row zu zwingen. */
type TriggerClassNameProp = { triggerClassName?: string };

/** Trigger-Button-Variante überschreiben (#455) — Default `ghost` passt zum
 * Dropdown-Menü-Kontext (`game-actions-menu.tsx`), wirkt aber freistehend
 * (z. B. `vereinsspiele-section.tsx`) ohne Rand/Füllung nicht als Button
 * erkennbar. Aufrufer außerhalb eines Menüs übergeben hier `"outline"`. */
type TriggerVariantProp = {
  triggerVariant?: VariantProps<typeof buttonVariants>["variant"];
};

/** Ausleihen — always self, no target to pick. Geht aus einer Einheit und,
 * als zusätzliche Buchung, wenn das Spiel schon zur Weitergabe bei mir
 * liegt (#852). */
export function BorrowGameDialog({
  gameCopyId,
  copyLabel,
  open,
  onOpenChange,
}: { gameCopyId: string } & ControlledDialogProps) {
  const hint = useLoanHint();
  return (
    <ActionDialog
      refresh
      trigger={
        open === undefined ? (
          <Button variant="ghost" size="sm" className={TRIGGER_CLASS}>
            Ausleihen
          </Button>
        ) : undefined
      }
      open={open}
      onOpenChange={onOpenChange}
      title={withCopyLabel("Spiel ausleihen", copyLabel)}
      description="Du buchst das Exemplar auf dich selbst aus."
      submitLabel="Ausleihen"
      action={() =>
        hint.afterHint(gameCopyId, () => scanReceiveGame(gameCopyId, "loan"))
      }
    >
      <LoanHintDialog {...hint.dialog} />
    </ActionDialog>
  );
}

/** Erhalten (#852) — ich bekomme das Spiel, als Ausleihe oder nur zur
 * Weitergabe. Überschreibt auch einen unbestätigten Eintrag an mich. */
export function ReceiveGameDialog({
  gameCopyId,
  copyLabel,
  open,
  onOpenChange,
  triggerClassName,
  triggerVariant = "ghost",
}: { gameCopyId: string } & ControlledDialogProps &
  TriggerClassNameProp &
  TriggerVariantProp) {
  const [mode, setMode] = useState<HandoverMode | null>(null);
  const hint = useLoanHint();

  return (
    <ActionDialog
      refresh
      trigger={
        open === undefined ? (
          <Button
            variant={triggerVariant}
            size="sm"
            className={cn(TRIGGER_CLASS, triggerClassName)}
          >
            Erhalten
          </Button>
        ) : undefined
      }
      open={open}
      onOpenChange={onOpenChange}
      title={withCopyLabel("Erhalten", copyLabel)}
      description="Du bekommst das Spiel. Wähle, wofür — dein Erhalt ist damit bestätigt."
      submitLabel="Erhalten"
      canSubmit={mode !== null}
      action={async () => {
        const book = () => scanReceiveGame(gameCopyId, mode!);
        return mode === "loan" ? hint.afterHint(gameCopyId, book) : book();
      }}
      onReset={() => setMode(null)}
    >
      <HandoverModeChoice
        value={mode}
        onChange={setMode}
        descriptions={RECEIVE_MODE_DESCRIPTIONS}
      />
      <LoanHintDialog {...hint.dialog} />
    </ActionDialog>
  );
}

/** Weitergeben — die abgebende Person wählt die empfangende, bestätigt ist
 * die Weitergabe erst durch deren eigenen Klick (siehe scanGiveToMeeple). */
export function GiveToMeepleDialog({
  gameCopyId,
  copyLabel,
  open,
  onOpenChange,
  triggerClassName,
  triggerVariant = "ghost",
}: { gameCopyId: string } & ControlledDialogProps &
  TriggerClassNameProp &
  TriggerVariantProp) {
  const [targets, setTargets] = useState<HoldingTarget[]>([]);
  const [selected, setSelected] = useState("");
  const [mode, setMode] = useState<HandoverMode | null>(null);
  // #465: QR-Scan des Ziel-Meeples bestätigt sofort.
  const [viaMeepleQrScan, setViaMeepleQrScan] = useState(false);
  const hint = useLoanHint();

  return (
    <ActionDialog
      refresh
      trigger={
        open === undefined ? (
          <Button
            variant={triggerVariant}
            size="sm"
            className={cn(TRIGGER_CLASS, triggerClassName)}
          >
            Weitergeben
          </Button>
        ) : undefined
      }
      open={open}
      onOpenChange={onOpenChange}
      title={withCopyLabel("Weitergeben", copyLabel)}
      description={
        viaMeepleQrScan
          ? "Ziel per persönlichem QR-Code bestätigt — die Weitergabe gilt sofort als abgeschlossen."
          : "Bestätigt ist die Weitergabe erst durch den Klick der empfangenden Person."
      }
      submitLabel="Weitergeben"
      canSubmit={selected !== "" && mode !== null}
      onOpen={async () => setTargets(meepleTargets(await scanListMeeples()))}
      action={async () => {
        const book = () =>
          scanGiveToMeeple(gameCopyId, selected, mode!, viaMeepleQrScan);
        return mode === "loan" ? hint.afterHint(gameCopyId, book) : book();
      }}
      onReset={() => {
        setMode(null);
        setSelected("");
        setViaMeepleQrScan(false);
      }}
    >
      <div className="flex flex-col gap-3">
        <HoldingTargetPicker
          targets={targets}
          value={selected || null}
          placeholder="Person suchen …"
          onPick={(id, source) => {
            setSelected(id ?? "");
            setViaMeepleQrScan(source === "meeple-qr");
          }}
        />
        <HandoverModeChoice
          value={mode}
          onChange={setMode}
          descriptions={GIVE_MODE_DESCRIPTIONS}
        />
        <LoanHintDialog {...hint.dialog} />
      </div>
    </ActionDialog>
  );
}

/** Einlagern (liegt bei einer Person) bzw. Umlagern (liegt in einer Einheit)
 * — Zieleinheit per Auswahl oder Scan des Einheiten-Codes. */
export function UnitTargetDialog({
  gameCopyId,
  copyLabel,
  action,
  open,
  onOpenChange,
}: {
  gameCopyId: string;
  action: "store" | "relocate";
} & ControlledDialogProps) {
  const [targets, setTargets] = useState<HoldingTarget[]>([]);
  const [selected, setSelected] = useState("");
  const label = COPY_ACTION_LABELS[action];

  return (
    <ActionDialog
      refresh
      trigger={
        open === undefined ? (
          <Button variant="ghost" size="sm" className={TRIGGER_CLASS}>
            {label}
          </Button>
        ) : undefined
      }
      open={open}
      onOpenChange={onOpenChange}
      title={withCopyLabel(label, copyLabel)}
      description="Wähle die Ziel-Einheit."
      submitLabel={label}
      canSubmit={selected !== ""}
      onOpen={async () => setTargets(unitTargets(await scanListUnits()))}
      action={() =>
        scanTransferGame(gameCopyId, { kind: "unit", unitId: selected })
      }
      onReset={() => setSelected("")}
    >
      <HoldingTargetPicker
        targets={targets}
        value={selected || null}
        placeholder="Einheit suchen …"
        onPick={(id) => setSelected(id ?? "")}
      />
    </ActionDialog>
  );
}
