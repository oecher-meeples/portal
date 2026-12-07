"use client";

import Link from "next/link";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  GripVertical,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/status-pill";
import { TableCell, TableRow } from "@/components/ui/table";
import { AssignKeeperDialog } from "@/components/feature/admin-einheiten/assign-keeper-dialog";
import {
  UnitActionsMenu,
  type UnitMenuContext,
} from "@/components/feature/admin-einheiten/unit-actions-menu";
import type { UnitOverviewRow } from "@/lib/ludothek/unit-overview";
import {
  STORAGE_UNIT_KIND_LABELS,
  type UnitTreeRow,
} from "@/lib/ludothek/unit-tree";
import { cn } from "@/lib/utils/cn";
import { UnitLockMarker } from "@/components/entities/unit-lock-marker";

/** Einrückung je Ebene in rem. */
export const UNIT_INDENT_REM = 1.25;

/** Eine Einheit im Baum: Zeile ist Ablageziel, der Griff links zieht sie. */
export function UnitTreeTableRow({
  row,
  isAdmin,
  menuContext,
  collapsed,
  onToggleCollapsed,
  isDropTarget,
  showsGames,
  onToggleGames,
}: {
  row: Extract<UnitTreeRow<UnitOverviewRow>, { type: "unit" }>;
  isAdmin: boolean;
  menuContext: UnitMenuContext;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  /** Ob die gerade gezogene Einheit hier abgelegt werden darf. */
  isDropTarget: boolean;
  showsGames: boolean;
  onToggleGames: () => void;
}) {
  const { unit, depth } = row;
  const isEvent = unit.kind === "EVENT";
  const canDrag = isAdmin && !isEvent && !unit.retired && !unit.locked;
  const {
    setNodeRef: setDragRef,
    listeners,
    attributes,
    isDragging,
  } = useDraggable({ id: unit.id, disabled: !canDrag });
  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: unit.id,
    disabled: !isDropTarget,
  });
  const Chevron = collapsed ? ChevronRight : ChevronDown;

  return (
    <TableRow
      ref={setDropRef}
      className={cn(
        isOver && "bg-primary/20",
        isDragging && "opacity-50",
        row.dimmed && "text-muted-foreground",
      )}
    >
      {isAdmin && (
        <TableCell className="w-8 pr-0">
          {canDrag && (
            <button
              type="button"
              ref={setDragRef}
              {...listeners}
              {...attributes}
              className="text-muted-foreground cursor-grab touch-none rounded p-1"
              aria-label={`${unit.code} ziehen`}
            >
              <GripVertical aria-hidden className="size-4" />
            </button>
          )}
        </TableCell>
      )}
      <TableCell className="font-mono">
        <div
          className="flex items-center gap-1"
          style={{ paddingLeft: `${depth * UNIT_INDENT_REM}rem` }}
        >
          {row.hasChildren ? (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-expanded={!collapsed}
              aria-label={`Inhalt von ${unit.code} ${collapsed ? "aufklappen" : "zuklappen"}`}
              className="cursor-pointer rounded p-0.5"
            >
              <Chevron aria-hidden className="size-4" />
            </button>
          ) : (
            <span aria-hidden className="w-5" />
          )}
          <Link href={`/admin/einheiten/${unit.id}`} className="link-brand">
            {unit.code}
          </Link>
          <UnitLockMarker
            locked={unit.locked}
            acceptsGames={unit.acceptsGames}
          />
        </div>
      </TableCell>
      <TableCell className="whitespace-normal">
        {unit.label}
        {row.eventHint && (
          <span className="text-muted-foreground block text-xs">
            in Event: {row.eventHint}
          </span>
        )}
      </TableCell>
      <TableCell>{STORAGE_UNIT_KIND_LABELS[unit.kind]}</TableCell>
      <TableCell className="text-muted-foreground whitespace-normal">
        {unit.keeperName ?? "—"}
        {unit.keeperInheritedFrom && (
          <span className="block text-xs">über {unit.keeperInheritedFrom}</span>
        )}
      </TableCell>
      <TableCell>{unit.gameCount}</TableCell>
      <TableCell className="text-right">
        <div className="flex items-center justify-end gap-2">
          <Button
            variant={showsGames ? "default" : "outline"}
            size="icon-sm"
            aria-pressed={showsGames}
            aria-label={`Spiele von ${unit.code} anzeigen`}
            onClick={onToggleGames}
          >
            <ArrowRight className="size-4" />
          </Button>
          {unit.retired ? (
            <StatusPill label="stillgelegt" tone="neutral" />
          ) : isAdmin ? (
            <UnitActionsMenu
              unit={{ ...unit, isEvent }}
              context={menuContext}
            />
          ) : isEvent ? null : (
            <AssignKeeperDialog
              unitId={unit.id}
              currentKeeperId={unit.keeperMeepleId}
              currentKeeperName={unit.keeperName}
              inheritedFrom={unit.keeperInheritedFrom}
              isAdmin={false}
              keeperOptions={menuContext.keeperOptions}
              selfMeepleId={menuContext.selfMeepleId}
            />
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}
