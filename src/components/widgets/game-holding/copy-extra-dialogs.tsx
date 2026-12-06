"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ActionDialog } from "@/components/ui/action-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import {
  MemberCombobox,
  type MemberOption,
} from "@/components/entities/member-combobox";
import { PruefbogenPanel } from "@/components/widgets/game-copy-check/pruefbogen-panel";
import {
  LoanHintDialog,
  useLoanHint,
} from "@/components/widgets/loan-hint/loan-hint-dialog";
import { requestCompletenessCheck } from "@/lib/ludothek/game-copies";
import {
  scanHandOverToExternal,
  scanLendToMember,
  scanListMembers,
} from "@/lib/ludothek/holding-actions-external";
import { withCopyLabel } from "@/lib/ludothek/copy-label";

type DialogProps = {
  gameCopyId: string;
  copyLabel?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** „An extern weitergegeben" aus Menü und Quick-Actions (#849). */
export function ExternalGiveDialog({
  gameCopyId,
  copyLabel,
  open,
  onOpenChange,
}: DialogProps) {
  const [name, setName] = useState("");
  const hint = useLoanHint();
  return (
    <ActionDialog
      refresh
      open={open}
      onOpenChange={onOpenChange}
      title={withCopyLabel("An extern weitergegeben", copyLabel)}
      description="Für Personen ohne Portal. Die Ausleihe läuft auf das Sammelkonto, der Name wird für den Spielewart notiert."
      submitLabel="Weitergeben"
      canSubmit={name.trim() !== ""}
      action={() =>
        hint.afterHint(gameCopyId, () =>
          scanHandOverToExternal(gameCopyId, name),
        )
      }
      onReset={() => setName("")}
    >
      <TextField
        id={`external-${gameCopyId}`}
        label="Vor- und Nachname"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <LoanHintDialog {...hint.dialog} />
    </ActionDialog>
  );
}

/** „An Vereinsmitglied ausgeben" (#849, `games:manage`). */
export function LendToMemberDialog({
  gameCopyId,
  copyLabel,
  open,
  onOpenChange,
}: DialogProps) {
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const hint = useLoanHint();
  return (
    <ActionDialog
      refresh
      open={open}
      onOpenChange={onOpenChange}
      title={withCopyLabel("An Vereinsmitglied ausgeben", copyLabel)}
      description="Das Spiel wird aus dem Bestand an das Mitglied ausgeliehen."
      submitLabel="Ausgeben"
      canSubmit={selected !== null}
      onOpen={async () => setMembers(await scanListMembers())}
      action={() =>
        hint.afterHint(gameCopyId, () =>
          scanLendToMember(gameCopyId, selected!),
        )
      }
      onReset={() => setSelected(null)}
    >
      <MemberCombobox
        options={members}
        value={selected}
        onValueChange={setSelected}
      />
      <LoanHintDialog {...hint.dialog} />
    </ActionDialog>
  );
}

/** „Prüfung anfordern" — wie jede Menü-Aktion erst nach Bestätigung. */
export function RequestCheckDialog({
  gameCopyId,
  copyLabel,
  open,
  onOpenChange,
}: DialogProps) {
  return (
    <ActionDialog
      refresh
      open={open}
      onOpenChange={onOpenChange}
      title={withCopyLabel("Prüfung anfordern", copyLabel)}
      description="Das Exemplar wird zur Prüfung auf Vollständigkeit markiert."
      submitLabel="Anfordern"
      action={() => requestCompletenessCheck(gameCopyId)}
    />
  );
}

/** „Kontrolle eintragen" (#850) — derselbe Prüfbogen wie in `/scan`. */
export function RecordCheckDialog({
  gameCopyId,
  copyLabel,
  gameTitle,
  open,
  onOpenChange,
}: DialogProps & { gameTitle: string }) {
  const router = useRouter();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {withCopyLabel("Kontrolle eintragen", copyLabel)}
          </DialogTitle>
        </DialogHeader>
        <PruefbogenPanel
          gameCopyId={gameCopyId}
          title={gameTitle}
          onDone={() => {
            onOpenChange(false);
            router.refresh();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
