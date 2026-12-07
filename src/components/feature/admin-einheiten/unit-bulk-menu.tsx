"use client";

import { useEffect, useState } from "react";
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
  MemberCombobox,
  type MemberOption,
} from "@/components/entities/member-combobox";
import {
  LoanSummaryDialog,
  useLoanSummary,
} from "@/components/widgets/loan-hint/loan-summary-dialog";
import { HandoverModeChoice } from "@/components/widgets/game-holding/handover-mode-choice";
import {
  bookInBulk,
  previewBulkBooking,
} from "@/lib/ludothek/bulk-booking-actions";
import type { BulkBooking, BulkKind } from "@/lib/ludothek/bulk-booking";
import { scanListMembers } from "@/lib/ludothek/holding-actions-external";
import {
  GIVE_MODE_DESCRIPTIONS,
  type HandoverMode,
} from "@/lib/ludothek/handover-mode";
import { UNIT_COMBOBOX_SEARCH } from "@/lib/ludothek/unit-suggestions";

const LABELS: Record<BulkKind, string> = {
  relocate: "Umlagern",
  borrow: "Ausleihen",
  "hand-out": "An Vereinsmitglied weitergeben",
};

type Preview = Awaited<ReturnType<typeof previewBulkBooking>>;

/** Der Dialog einer Sammelaktion; nennt vorab, was ausgelassen wird. */
function BulkDialog({
  kind,
  copyIds,
  targets,
  onClose,
  onLoaned,
}: {
  kind: BulkKind;
  copyIds: string[];
  targets: IdOption[];
  onClose: () => void;
  /** Exemplare, für die eine Ausleihe entstanden ist (#1075). */
  onLoaned: (gameCopyIds: string[]) => void;
}) {
  const [targetUnitId, setTargetUnitId] = useState<string | null>(null);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [mode, setMode] = useState<HandoverMode | null>(null);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [preview, setPreview] = useState<Preview | null>(null);

  useEffect(() => {
    let stale = false;
    void previewBulkBooking(copyIds, kind, targetUnitId ?? undefined).then(
      (result) => {
        if (!stale) setPreview(result);
      },
    );
    return () => {
      stale = true;
    };
  }, [copyIds, kind, targetUnitId]);

  useEffect(() => {
    if (kind === "hand-out") void scanListMembers().then(setMembers);
  }, [kind]);

  const booking: BulkBooking | null =
    kind === "borrow"
      ? { kind }
      : kind === "relocate"
        ? targetUnitId
          ? { kind, targetUnitId }
          : null
        : memberId && mode
          ? { kind, memberId, mode }
          : null;

  return (
    <ActionDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={LABELS[kind]}
      submitLabel={LABELS[kind]}
      pendingLabel="Buche…"
      canSubmit={booking !== null && (preview?.movableCount ?? 0) > 0}
      refresh
      action={async () => {
        const result = await bookInBulk(copyIds, booking!);
        const isLoan =
          booking!.kind === "borrow" ||
          (booking!.kind === "hand-out" && booking!.mode === "loan");
        if (isLoan && "bookedIds" in result) onLoaned(result.bookedIds);
        return result;
      }}
    >
      <p className="text-sm">
        {preview ? `Betroffene Spiele: ${preview.movableCount}` : "Zähle…"}
      </p>
      {preview && preview.skipped.length > 0 && (
        <div className="text-muted-foreground max-h-32 overflow-y-auto text-sm">
          <p>Bleiben, wie sie sind:</p>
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
      {kind === "relocate" && (
        <IdCombobox
          options={targets}
          value={targetUnitId}
          onValueChange={setTargetUnitId}
          placeholder="Ziel suchen …"
          {...UNIT_COMBOBOX_SEARCH}
        />
      )}
      {kind === "hand-out" && (
        <>
          <MemberCombobox
            options={members}
            value={memberId}
            onValueChange={setMemberId}
          />
          <HandoverModeChoice
            value={mode}
            onChange={setMode}
            descriptions={GIVE_MODE_DESCRIPTIONS}
          />
        </>
      )}
    </ActionDialog>
  );
}

/** Sammelaktionen für alle Spiele der Liste (#1042). */
export function UnitBulkMenu({
  copyIds,
  targets,
  canHandOut,
  only,
  label = "Aktionen für alle Spiele",
}: {
  copyIds: string[];
  /** Mögliche Ziel-Einheiten fürs Umlagern. */
  targets: IdOption[];
  /** `games:manage` — Ausgeben an Vereinsmitglieder. */
  canHandOut: boolean;
  /** Engt die angebotenen Aktionen ein. */
  only?: BulkKind[];
  label?: string;
}) {
  const [open, setOpen] = useState<{ kind: BulkKind; ids: string[] } | null>(
    null,
  );
  const loans = useLoanSummary();
  const allowed: BulkKind[] = canHandOut
    ? ["relocate", "borrow", "hand-out"]
    : ["relocate", "borrow"];
  const kinds = allowed.filter((kind) => !only || only.includes(kind));

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              disabled={copyIds.length === 0}
            >
              <MoreHorizontal className="size-4" />
              <span className="sr-only">{label}</span>
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-auto">
          {kinds.map((kind) => (
            <DropdownMenuItem
              key={kind}
              // Die Liste beim Öffnen festhalten, damit die Vorschau stabil bleibt.
              onClick={() => setOpen({ kind, ids: copyIds })}
            >
              {LABELS[kind]} …
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {open && (
        <BulkDialog
          kind={open.kind}
          copyIds={open.ids}
          targets={targets}
          onClose={() => setOpen(null)}
          onLoaned={(ids) => {
            loans.add(...ids);
            void loans.show();
          }}
        />
      )}
      {loans.error && <p className="text-destructive text-sm">{loans.error}</p>}
      <LoanSummaryDialog {...loans.dialog} />
    </>
  );
}
