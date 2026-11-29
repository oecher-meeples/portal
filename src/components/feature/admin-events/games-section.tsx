"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { createEventShelf } from "@/components/feature/admin-events/games-actions";
import { GamesCleanupDialog } from "@/components/feature/admin-events/games-cleanup-dialog";
import { scannerModeHref } from "@/lib/ludothek/scanner-modes";
import { shortIdFromUnitCode } from "@/lib/short-id/short-id";
import { STORAGE_UNIT_KIND_LABELS } from "@/lib/ludothek/storage-unit-kind";
import type {
  EventUnitTree,
  EventUnitTreeNode,
} from "@/lib/ludothek/event-unit-tree";

function copyCountLabel(count: number) {
  return `${count} Exemplar${count === 1 ? "" : "e"}`;
}

function CreateShelfDialog({ eventId }: { eventId: string }) {
  const [label, setLabel] = useState("");
  return (
    <ActionDialog
      trigger={
        <Button type="button" variant="outline" size="sm" className="gap-1.5">
          <Plus className="size-4" />
          Regal anlegen
        </Button>
      }
      title="Regal für dieses Event anlegen"
      description="Das Regal hängt unter der Event-Einheit; der Code (OM-SHELF-nnnn) wird automatisch vergeben."
      submitLabel="Regal anlegen"
      pendingLabel="Lege an…"
      canSubmit={Boolean(label.trim())}
      action={() => createEventShelf(eventId, label)}
      onReset={() => setLabel("")}
    >
      <TextField
        id={`event-${eventId}-shelf-label`}
        label="Label"
        value={label}
        onChange={(event) => setLabel(event.target.value)}
        placeholder="z. B. Regal Kennerspiele"
        required
      />
    </ActionDialog>
  );
}

function UnitRow({ unit }: { unit: EventUnitTreeNode }) {
  return (
    <li
      className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm"
      style={{ paddingLeft: `${unit.depth - 1}rem` }}
    >
      <span className="font-medium">{unit.label}</span>
      <span className="text-muted-foreground font-mono text-xs">
        {unit.code}
      </span>
      <span className="text-muted-foreground text-xs">
        {STORAGE_UNIT_KIND_LABELS[unit.kind]} ·{" "}
        {unit.createdForEvent ? "für dieses Event angelegt" : "umgelagert"} ·{" "}
        {copyCountLabel(unit.copyCount)}
      </span>
    </li>
  );
}

/** Card „Spiele“ der Event-Detailseite (#756) — nur bei „Vereinsspiele dabei“. */
export function GamesSection({
  eventId,
  tree,
  cleanupBlockedReason = null,
  actions,
}: {
  eventId: string;
  tree: EventUnitTree | null;
  /** Warum Aufräumen noch nicht geht (#757), `null` = möglich. */
  cleanupBlockedReason?: string | null;
  /** Weitere Schaltflächen neben den festen Aktionen. */
  actions?: ReactNode;
}) {
  if (!tree) {
    return (
      <p className="text-muted-foreground pb-2 text-sm">
        Keine Event-Einheit vorhanden — sie entsteht, sobald das Event den
        Entwurf verlässt, oder wurde bereits aufgeräumt.
      </p>
    );
  }
  if (tree.retired) {
    return (
      <p className="text-muted-foreground pb-2 text-sm">
        Die Event-Einheit {tree.root.label} ({tree.root.code}) wurde aufgeräumt
        und ist stillgelegt; die Historie bleibt erhalten.
      </p>
    );
  }
  const { root, attached } = tree;
  const rootShortId = shortIdFromUnitCode(root.code);
  return (
    <div className="flex flex-col gap-3 pb-2">
      <p className="text-sm">
        Event-Einheit:{" "}
        {rootShortId ? (
          <Link
            href={`/ludothek?einheit=${rootShortId.kind}-${rootShortId.id}`}
            className="link-brand font-medium"
          >
            {root.label}
          </Link>
        ) : (
          <span className="font-medium">{root.label}</span>
        )}{" "}
        <span className="text-muted-foreground font-mono text-xs">
          {root.code}
        </span>
        <span className="text-muted-foreground text-xs">
          {" "}
          · {copyCountLabel(root.copyCount)} direkt darin
        </span>
      </p>
      {attached.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Noch keine Regale — Spiele liegen unsortiert in der Event-Einheit.
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {attached.map((unit) => (
            <UnitRow key={unit.id} unit={unit} />
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <CreateShelfDialog eventId={eventId} />
        <Link
          href={`/admin/events/${eventId}/regal-qr`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Print shelf QR
        </Link>
        {actions}
        <GamesCleanupDialog
          eventId={eventId}
          units={attached}
          blockedReason={cleanupBlockedReason}
        />
        <Link
          href={scannerModeHref("uebergeben", root.id)}
          className="link-brand text-sm"
        >
          Vorhandene Regale/Boxen umlagern
        </Link>
      </div>
    </div>
  );
}
