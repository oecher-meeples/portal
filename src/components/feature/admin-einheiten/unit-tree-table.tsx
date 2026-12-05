"use client";

import { useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { ActionDialog } from "@/components/ui/action-dialog";
import { SortableTableHead } from "@/components/ui/sortable-table-head";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { setUnitParent } from "@/components/feature/admin-einheiten/actions";
import type { UnitMenuContext } from "@/components/feature/admin-einheiten/unit-actions-menu";
import {
  UNIT_INDENT_REM,
  UnitTreeTableRow,
} from "@/components/feature/admin-einheiten/unit-tree-row";
import type { UnitOverviewRow } from "@/lib/ludothek/unit-overview";
import {
  canDropUnit,
  type UnitSort,
  type UnitSortKey,
  type UnitTreeRow,
} from "@/lib/ludothek/unit-tree";
import { cn } from "@/lib/utils/cn";

const ROOT_DROP_ID = "drop-root";

const COLUMNS: { key: UnitSortKey; label: string }[] = [
  { key: "code", label: "Code" },
  { key: "label", label: "Label" },
  { key: "kind", label: "Art" },
  { key: "keeper", label: "Verwahrer" },
  { key: "games", label: "Spiele" },
];

function RootDropZone() {
  const { setNodeRef, isOver } = useDroppable({ id: ROOT_DROP_ID });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "border-primary mb-2 rounded-lg border-2 border-dashed p-3 text-center text-sm",
        isOver && "bg-primary/20",
      )}
    >
      Hier ablegen: oberste Ebene
    </div>
  );
}

/** Der Baum samt Drag & Drop (#1041); jedes Ablegen wird erst bestätigt. */
export function UnitTreeTable({
  rows,
  units,
  isAdmin,
  menuContext,
  sort,
  onSort,
  collapsed,
  onToggleCollapsed,
  onReveal,
  shownGames,
  onToggleGames,
}: {
  rows: UnitTreeRow<UnitOverviewRow>[];
  /** Alle Einheiten, auch ausgeblendete — für die Ablageregeln. */
  units: UnitOverviewRow[];
  isAdmin: boolean;
  menuContext: UnitMenuContext;
  sort: UnitSort;
  onSort: (key: UnitSortKey) => void;
  collapsed: ReadonlySet<string>;
  onToggleCollapsed: (unitId: string) => void;
  onReveal: (levelKey: string) => void;
  /** Einheiten, deren Spiele rechts stehen. */
  shownGames: ReadonlyMap<string, boolean>;
  onToggleGames: (unitId: string) => void;
}) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [drop, setDrop] = useState<{
    unit: UnitOverviewRow;
    target: UnitOverviewRow | null;
  } | null>(null);
  const sensors = useSensors(
    // Erst ab etwas Weg ziehen, damit ein Tippen keinen Drag auslöst.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const columnCount = COLUMNS.length + (isAdmin ? 2 : 1);

  function handleDragEnd({ active, over }: DragEndEvent) {
    setDraggedId(null);
    if (!over) return;
    const targetId = over.id === ROOT_DROP_ID ? null : String(over.id);
    const unit = units.find((u) => u.id === active.id);
    if (!unit || !canDropUnit(units, unit.id, targetId)) return;
    setDrop({ unit, target: units.find((u) => u.id === targetId) ?? null });
  }

  return (
    <DndContext
      id="unit-tree"
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={({ active }) => setDraggedId(String(active.id))}
      onDragCancel={() => setDraggedId(null)}
      onDragEnd={handleDragEnd}
    >
      <div>
        {draggedId && canDropUnit(units, draggedId, null) && <RootDropZone />}
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                {isAdmin && (
                  <TableHead>
                    <span className="sr-only">Ziehen</span>
                  </TableHead>
                )}
                {COLUMNS.map((column) => (
                  <SortableTableHead
                    key={column.key}
                    label={column.label}
                    direction={sort.key === column.key ? sort.direction : null}
                    onSort={() => onSort(column.key)}
                  />
                ))}
                <TableHead>
                  <span className="sr-only">Aktionen</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={columnCount}
                    className="text-muted-foreground text-center"
                  >
                    Keine Aufbewahrungseinheiten.
                  </TableCell>
                </TableRow>
              )}
              {rows.map((row) =>
                row.type === "unit" ? (
                  <UnitTreeTableRow
                    key={row.unit.id}
                    row={row}
                    isAdmin={isAdmin}
                    menuContext={menuContext}
                    collapsed={collapsed.has(row.unit.id)}
                    onToggleCollapsed={() => onToggleCollapsed(row.unit.id)}
                    showsGames={shownGames.has(row.unit.id)}
                    onToggleGames={() => onToggleGames(row.unit.id)}
                    isDropTarget={
                      draggedId !== null &&
                      canDropUnit(units, draggedId, row.unit.id)
                    }
                  />
                ) : (
                  <TableRow key={`hidden-${row.levelKey}`}>
                    <TableCell colSpan={columnCount}>
                      <button
                        type="button"
                        onClick={() => onReveal(row.levelKey)}
                        className="text-muted-foreground hover:text-foreground cursor-pointer text-sm"
                        style={{
                          paddingLeft: `${(row.depth + 1) * UNIT_INDENT_REM}rem`,
                        }}
                      >
                        (+ {row.count}{" "}
                        {row.count === 1
                          ? "weitere Aufbewahrungseinheit"
                          : "weitere Aufbewahrungseinheiten"}
                        )
                      </button>
                    </TableCell>
                  </TableRow>
                ),
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {drop && (
        <ActionDialog
          open
          onOpenChange={(open) => {
            if (!open) setDrop(null);
          }}
          title={`${drop.unit.code} verschieben?`}
          description={
            drop.target
              ? `${drop.unit.code} wird samt Inhalt in ${drop.target.code} (${drop.target.label}) gestellt.`
              : `${drop.unit.code} wird samt Inhalt auf die oberste Ebene gestellt.`
          }
          submitLabel="Verschieben"
          pendingLabel="Verschiebe…"
          refresh
          action={() => setUnitParent(drop.unit.id, drop.target?.id ?? null)}
        />
      )}
    </DndContext>
  );
}
