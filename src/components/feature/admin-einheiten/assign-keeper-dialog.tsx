"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { assignStorageUnitKeeper } from "@/components/feature/admin-einheiten/actions";

export type KeeperOption = { id: string; displayName: string };

/**
 * Admins can hand a unit's keeper role to anyone; everyone else can only
 * claim it for themselves.
 */
export function AssignKeeperDialog({
  unitId,
  currentKeeperId,
  currentKeeperName,
  inheritedFrom,
  isAdmin,
  keeperOptions,
  selfMeepleId,
  open,
  onOpenChange,
}: {
  unitId: string;
  currentKeeperId: string | null;
  currentKeeperName: string | null;
  /** Gesetzt, wenn der Name aus der Kette geerbt ist — `currentKeeperId` bleibt
   * dann leer (#1036). */
  inheritedFrom?: string | null;
  isAdmin: boolean;
  keeperOptions: KeeperOption[];
  selfMeepleId: string;
  /** Von außen gesteuert (Menüeintrag) — dann ohne eigenen Button. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [selected, setSelected] = useState(currentKeeperId ?? "");
  const keeperText =
    currentKeeperName && inheritedFrom
      ? `${currentKeeperName} (über ${inheritedFrom})`
      : currentKeeperName;

  if (!isAdmin) {
    const isSelf = currentKeeperId === selfMeepleId;
    return (
      <ActionDialog
        trigger={
          <Button size="sm" variant="outline" disabled={isSelf}>
            {isSelf ? "Du bist Verwahrer" : "Mir zuweisen"}
          </Button>
        }
        title="Einheit übernehmen"
        description={
          keeperText
            ? `Aktueller Verwahrer: ${keeperText}. Du übernimmst die Einheit.`
            : "Du wirst Verwahrer dieser Einheit."
        }
        submitLabel="Übernehmen"
        action={() => assignStorageUnitKeeper(unitId, selfMeepleId)}
      />
    );
  }

  return (
    <ActionDialog
      open={open}
      onOpenChange={onOpenChange}
      trigger={
        open === undefined ? (
          <Button size="sm" variant="outline">
            Verwahrer zuweisen
          </Button>
        ) : undefined
      }
      title="Verwahrer zuweisen"
      description={
        keeperText ? `Aktuell: ${keeperText}` : "Aktuell kein Verwahrer."
      }
      submitLabel="Zuweisen"
      action={() => assignStorageUnitKeeper(unitId, selected || null)}
      onReset={() => setSelected(currentKeeperId ?? "")}
    >
      <NativeSelect
        value={selected}
        onChange={(event) => setSelected(event.target.value)}
        size="md"
      >
        <option value="">— kein eigener Verwahrer (erbt) —</option>
        {keeperOptions.map((meeple) => (
          <option key={meeple.id} value={meeple.id}>
            {meeple.displayName}
          </option>
        ))}
      </NativeSelect>
    </ActionDialog>
  );
}
