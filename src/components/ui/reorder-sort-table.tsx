"use client";

import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type ReorderSortColumn = {
  key: string;
  label: string;
  numeric?: boolean;
};

export type ReorderSortState = { key: string; dir: "asc" | "desc" };

function HeaderCell({
  column,
  sortIndex,
  sort,
  onSort,
}: {
  column: ReorderSortColumn;
  sortIndex: number;
  sort: ReorderSortState[];
  onSort: (key: string) => void;
}) {
  const drag = useDraggable({ id: column.key });
  const drop = useDroppable({ id: column.key });
  const current = sort[sortIndex];
  const Arrow = current?.dir === "desc" ? ArrowDown : ArrowUp;

  return (
    <th
      ref={(node) => {
        drag.setNodeRef(node);
        drop.setNodeRef(node);
      }}
      aria-sort={
        current ? (current.dir === "asc" ? "ascending" : "descending") : "none"
      }
      className={cn(
        "bg-muted/50 relative border-b p-0 font-semibold",
        column.numeric ? "text-right" : "text-left",
        drag.isDragging && "opacity-40",
        drop.isOver && !drag.isDragging && "ring-primary ring-2 ring-inset",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-0.5 pl-1",
          column.numeric && "justify-end",
        )}
      >
        <span
          {...drag.listeners}
          {...drag.attributes}
          role="presentation"
          tabIndex={-1}
          aria-hidden
          className="text-muted-foreground cursor-grab touch-none"
          title="Zum Verschieben ziehen"
        >
          <GripVertical className="size-4" />
        </span>
        <button
          type="button"
          onClick={() => onSort(column.key)}
          aria-label={`${column.label} sortieren`}
          className="flex items-center gap-1 rounded px-2 py-2 whitespace-nowrap"
        >
          {column.label}
          {current && <Arrow className="text-primary size-3.5" />}
          {current && sort.length > 1 && (
            <span className="bg-primary text-primary-foreground flex size-4 items-center justify-center rounded-full text-[10px]">
              {sortIndex + 1}
            </span>
          )}
        </button>
      </div>
    </th>
  );
}

/**
 * Vorschau-Tabelle, deren Kopfzeile sich per Drag & Drop umsortieren lässt
 * (Griff links) und per Klick sortiert (aufsteigend, absteigend, aus — das
 * Weiterschalten übernimmt der Aufrufer). Fachfrei: sie zeigt nur Text und
 * meldet, was der Nutzer tut.
 */
export function ReorderSortTable({
  columns,
  rows,
  sort,
  onSort,
  onReorder,
  emptyText = "Keine Datensätze.",
}: {
  columns: ReorderSortColumn[];
  rows: string[][];
  sort: ReorderSortState[];
  onSort: (key: string) => void;
  onReorder: (fromKey: string, toKey: string) => void;
  emptyText?: string;
}) {
  const sensors = useSensors(
    // Ein paar Pixel Zug, damit der Klick auf den Spaltennamen nicht schon
    // als Ziehen gilt.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (over && active.id !== over.id) {
      onReorder(String(active.id), String(over.id));
    }
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <DndContext
        id="reorder-sort-table"
        sensors={sensors}
        onDragEnd={handleDragEnd}
      >
        <table className="w-full text-sm">
          <thead>
            <tr>
              {columns.map((column) => (
                <HeaderCell
                  key={column.key}
                  column={column}
                  sort={sort}
                  sortIndex={sort.findIndex(
                    (entry) => entry.key === column.key,
                  )}
                  onSort={onSort}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-b last:border-b-0">
                {row.map((text, cellIndex) => (
                  <td
                    key={cellIndex}
                    className={cn(
                      "px-3 py-2 whitespace-nowrap",
                      columns[cellIndex]?.numeric && "text-right",
                    )}
                  >
                    {text || <span className="text-muted-foreground">–</span>}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="text-muted-foreground px-3 py-4"
                >
                  {emptyText}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </DndContext>
    </div>
  );
}
