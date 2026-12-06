"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  CalendarMinus,
  CalendarPlus,
  ClipboardCheck,
  ClipboardList,
  HandCoins,
  Package,
  PackagePlus,
  Pencil,
  Trash2,
  Undo2,
  UserCheck,
  UserRoundPlus,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Explained } from "@/components/ui/explained";
import { GameZustandPill } from "@/components/entities/game-zustand-pill";
import {
  COPY_ACTION_DESCRIPTIONS,
  availableCopyActions,
  copyActionLabel,
  type CopyActionKey,
} from "@/lib/ludothek/copy-actions";
import { formatShortIdSlug } from "@/lib/short-id/short-id";
import { CopyActionDialog } from "@/components/widgets/game-holding/copy-action-dialog";
import { useCopyActionData } from "@/components/widgets/game-holding/use-copy-action-data";

const ACTION_ICONS: Record<CopyActionKey, LucideIcon> = {
  borrow: HandCoins,
  "lend-member": UserCheck,
  give: ArrowLeftRight,
  "give-external": UserRoundPlus,
  receive: Undo2,
  store: PackagePlus,
  relocate: Package,
  "event-issue": HandCoins,
  "event-return": Undo2,
  "event-add": CalendarPlus,
  "event-remove": CalendarMinus,
  "check-request": ClipboardList,
  "check-record": ClipboardCheck,
  condition: Pencil,
  deinventorise: Trash2,
  "swap-inventory-number": ArrowLeftRight,
  delete: Trash2,
};

/**
 * Leiste für das per QR-Code vorausgewählte Exemplar (`/ludothek/<spiel>/
 * inv-<n>`, #548): zeigt, welches Exemplar gemeint ist, und die Aktionen, die
 * gerade Sinn ergeben — dieselbe Regel und derselbe Datenaufbau wie im
 * ⋮-Menü. Deinventarisieren bleibt bewusst im Menü der Exemplar-Liste — zu
 * destruktiv für einen Ein-Klick-Button direkt nach dem Scan.
 */
export function GameCopyQuickActions({
  inventoryNumber,
  copyId,
  boardGameId,
  boardGameTitle,
}: {
  inventoryNumber: number;
  /** Nur für interne Nutzer gesetzt — Gäste sehen nur, welches Exemplar
   * gescannt wurde. */
  copyId?: string;
  boardGameId: string;
  boardGameTitle: string;
}) {
  const [openAction, setOpenAction] = useState<CopyActionKey | null>(null);

  return (
    <section
      aria-label="Ausgewähltes Exemplar"
      className="border-foreground/30 bg-primary/10 flex flex-col gap-3 rounded-lg border p-4"
    >
      <span className="text-sm font-medium">
        Exemplar {formatShortIdSlug({ kind: "inv", id: inventoryNumber })}
      </span>
      {copyId && (
        <QuickActionBar
          copyId={copyId}
          boardGameId={boardGameId}
          boardGameTitle={boardGameTitle}
          openAction={openAction}
          onOpenAction={setOpenAction}
        />
      )}
    </section>
  );
}

function QuickActionBar({
  copyId,
  boardGameId,
  boardGameTitle,
  openAction,
  onOpenAction,
}: {
  copyId: string;
  boardGameId: string;
  boardGameTitle: string;
  openAction: CopyActionKey | null;
  onOpenAction: (action: CopyActionKey | null) => void;
}) {
  const { data, reload } = useCopyActionData([copyId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const copy = data?.copies[0];
  if (!copy) return null;
  const actions = availableCopyActions(copy, data.context).filter(
    (action) =>
      !["swap-inventory-number", "deinventorise", "delete"].includes(action),
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <GameZustandPill zustand={copy.zustand} />
        {copy.locationChain && (
          <span className="text-muted-foreground text-sm">
            {copy.locationChain}
          </span>
        )}
      </div>

      {actions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {actions.map((action) => {
            const Icon = ACTION_ICONS[action];
            return (
              <Explained key={action} text={COPY_ACTION_DESCRIPTIONS[action]}>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => onOpenAction(action)}
                >
                  <Icon className="size-4" />
                  {copyActionLabel(action, copy)}
                </Button>
              </Explained>
            );
          })}
        </div>
      )}

      {openAction && (
        <CopyActionDialog
          action={openAction}
          copy={copy}
          boardGameId={boardGameId}
          boardGameTitle={boardGameTitle}
          onOpenChange={(open) => {
            if (!open) {
              onOpenAction(null);
              void reload();
            }
          }}
        />
      )}
    </>
  );
}
