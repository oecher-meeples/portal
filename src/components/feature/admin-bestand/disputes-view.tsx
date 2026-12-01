"use client";

import { useState } from "react";
import Link from "next/link";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { cardVariants } from "@/components/ui/card";
import { TextAreaField } from "@/components/ui/field";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeading } from "@/components/ui/page-heading";
import { ContactPersonLine } from "@/components/entities/contact-person";
import { MemberCombobox } from "@/components/entities/member-combobox";
import {
  HoldingTargetPicker,
  unitTargets,
  type HoldingTarget,
} from "@/components/widgets/game-holding/holding-target-picker";
import { HandoverModeChoice } from "@/components/widgets/game-holding/handover-mode-choice";
import {
  assignDisputedCopy,
  deinventoriseDisputedCopy,
  storeDisputedCopy,
} from "@/lib/ludothek/holding-dispute-actions";
import { scanListUnits } from "@/lib/ludothek/holding-actions";
import {
  GIVE_MODE_DESCRIPTIONS,
  type HandoverMode,
} from "@/lib/ludothek/handover-mode";
import { copyLabelFor, withCopyLabel } from "@/lib/ludothek/copy-label";
import { cn } from "@/lib/utils/cn";
import { formatDatePlain } from "@/lib/utils/format";
import type { DisputeRow } from "@/lib/ludothek/holding-disputes-read";
import type { AssignableMember } from "@/lib/ludothek/anonymous-loans";

const trigger = (label: string) => (
  <Button size="sm" variant="outline">
    {label}
  </Button>
);

function AssignDialog({
  disputeId,
  title,
  members,
}: {
  disputeId: string;
  title: string;
  members: AssignableMember[];
}) {
  const [memberId, setMemberId] = useState<string | null>(null);
  const [mode, setMode] = useState<HandoverMode | null>(null);
  return (
    <ActionDialog
      refresh
      trigger={trigger("Person zuweisen")}
      title={`Person zuweisen · ${title}`}
      description="Das Spiel liegt nachweislich bei dieser Person. Der Fall ist damit abgeschlossen."
      submitLabel="Zuweisen"
      canSubmit={memberId !== null && mode !== null}
      action={() => assignDisputedCopy(disputeId, memberId!, mode!)}
      onReset={() => {
        setMemberId(null);
        setMode(null);
      }}
    >
      <div className="flex flex-col gap-3">
        <MemberCombobox
          options={members.map((member) => ({
            id: member.id,
            displayName: member.label,
          }))}
          value={memberId}
          onValueChange={setMemberId}
        />
        <HandoverModeChoice
          value={mode}
          onChange={setMode}
          descriptions={GIVE_MODE_DESCRIPTIONS}
        />
      </div>
    </ActionDialog>
  );
}

function StoreDialog({
  disputeId,
  title,
}: {
  disputeId: string;
  title: string;
}) {
  const [units, setUnits] = useState<HoldingTarget[]>([]);
  const [unitId, setUnitId] = useState<string | null>(null);
  return (
    <ActionDialog
      refresh
      trigger={trigger("Einlagern")}
      title={`Einlagern · ${title}`}
      description="Das Spiel ist wieder da. Der Fall ist damit abgeschlossen."
      submitLabel="Einlagern"
      canSubmit={unitId !== null}
      onOpen={async () => setUnits(unitTargets(await scanListUnits()))}
      action={() => storeDisputedCopy(disputeId, unitId!)}
      onReset={() => setUnitId(null)}
    >
      <HoldingTargetPicker
        targets={units}
        value={unitId}
        placeholder="Einheit suchen …"
        onPick={(id) => setUnitId(id)}
      />
    </ActionDialog>
  );
}

function DeinventoriseDialog({
  disputeId,
  title,
}: {
  disputeId: string;
  title: string;
}) {
  const [comment, setComment] = useState("");
  return (
    <ActionDialog
      refresh
      trigger={trigger("Deinventarisieren")}
      title={`Deinventarisieren · ${title}`}
      description="Das Exemplar verlässt den Bestand. Der Fall ist damit abgeschlossen."
      submitLabel="Deinventarisieren"
      submitVariant="destructive"
      canSubmit={comment.trim() !== ""}
      action={() => deinventoriseDisputedCopy(disputeId, comment)}
      onReset={() => setComment("")}
    >
      <TextAreaField
        id={`deinventorise-${disputeId}`}
        label="Kommentar"
        value={comment}
        onChange={(event) => setComment(event.target.value)}
      />
    </ActionDialog>
  );
}

/** Klärungsfälle des Spielewarts (#856). */
export function DisputesView({
  disputes,
  members,
}: {
  disputes: DisputeRow[];
  members: AssignableMember[];
}) {
  return (
    <PageContainer className="gap-4">
      <PageHeading
        eyebrow="Bestandsverwaltung"
        title="Klärungsfälle"
        description="Abgelehnte Buchungen: Der Verbleib des Spiels ist ungeklärt, bis du den Fall abschließt."
      />
      {disputes.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Keine offenen Klärungsfälle.
        </p>
      ) : (
        <ul className={cn(cardVariants({ size: "flush" }), "divide-y")}>
          {disputes.map((dispute) => {
            const title = withCopyLabel(
              dispute.gameTitle,
              copyLabelFor(dispute.inventoryNumber),
            );
            return (
              <li key={dispute.id} className="flex flex-col gap-2 p-4 text-sm">
                <Link
                  href={`/ludothek/${dispute.boardGameSlug}`}
                  className="hover:brand-underline w-fit font-medium"
                >
                  {title}
                </Link>
                <ContactPersonLine
                  label="Abgelehnt von"
                  person={dispute.rejectedBy}
                />
                {dispute.givenBy && (
                  <ContactPersonLine
                    label="Zurückgebucht an"
                    person={dispute.givenBy}
                  />
                )}
                <span className="text-muted-foreground text-xs">
                  am {formatDatePlain(dispute.rejectedAt)}
                  {dispute.reason ? ` · „${dispute.reason}“` : ""}
                </span>
                <div className="flex flex-wrap gap-2">
                  <AssignDialog
                    disputeId={dispute.id}
                    title={title}
                    members={members}
                  />
                  <StoreDialog disputeId={dispute.id} title={title} />
                  <DeinventoriseDialog disputeId={dispute.id} title={title} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </PageContainer>
  );
}
