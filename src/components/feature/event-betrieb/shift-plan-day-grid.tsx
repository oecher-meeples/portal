"use client";

import { usePinchZoom } from "@/components/ui/use-pinch-zoom";
import { ShiftPlanPerson } from "@/components/feature/event-betrieb/shift-plan-person";
import { rowWeights, type ExportDay } from "@/lib/events/shift-plan-export";
import type { ShiftPlanHelper } from "@/lib/events/shift-plan-view";
import { cn } from "@/lib/utils/cn";
import { formatTimePlain } from "@/lib/utils/format";

/** Höhe einer regulären Schicht in px; kürzere Zeilen nie unter dem Profilbild. */
const REGULAR_ROW_PX = 88;
const MIN_ROW_PX = 52;

/** Gelbe Akzente wie im bunten PDF (#825). */
const HEADER_CLASS = "bg-yellow-300 text-yellow-950";
const HATCH_CLASS =
  "bg-[repeating-linear-gradient(135deg,transparent,transparent_6px,var(--color-yellow-500)_6px,var(--color-yellow-500)_7px)] opacity-40";

/** Kopfschrift folgt dem Zoom, bleibt aber lesbar (#1053). */
function headerFontSize(scale: number) {
  return Math.max(9, 14 * scale);
}

/** Zelle bzw. Block im Raster; Zeile 1 und Spalte 1 sind die Beschriftungen. */
function area(column: number, startRow: number, columns = 1, rows = 1) {
  return {
    gridColumn: `${column + 2} / span ${columns}`,
    gridRow: `${startRow + 2} / span ${rows}`,
  };
}

/** Raster Zeit × Rolle eines Tages wie im PDF-Export, horizontal scrollbar mit
 * stehender Zeitspalte (#1032). Auf Touch-Geräten mit zwei Fingern zoombar;
 * dann scrollt es auch senkrecht in sich mit stehender Kopfzeile (#1053). */
export function ShiftPlanDayGrid({
  day,
  helpers,
}: {
  day: ExportDay;
  helpers: Record<string, ShiftPlanHelper>;
}) {
  const { attach, scale, enabled, touchAction } = usePinchZoom();
  const rows = rowWeights(day).map(
    (weight) =>
      `minmax(${Math.max(MIN_ROW_PX, weight * REGULAR_ROW_PX) * scale}px, auto)`,
  );

  return (
    <div
      ref={attach}
      className={cn(
        "overflow-x-auto rounded-lg border",
        enabled && "max-h-[75vh] overflow-y-auto",
      )}
      style={{ touchAction }}
    >
      <div
        className="grid min-w-full text-sm"
        style={{
          gridTemplateColumns: `4.5rem repeat(${day.columnCount}, minmax(${10 * scale}rem, 1fr))`,
          gridTemplateRows: `auto ${rows.join(" ")}`,
        }}
      >
        <div
          className="bg-card sticky top-0 left-0 z-30 border-r border-b"
          style={{ gridColumn: 1, gridRow: 1 }}
        />
        {day.columns.map((group) => (
          <div
            key={group.roleId}
            className={cn(
              HEADER_CLASS,
              "border-foreground/40 sticky top-0 z-20 min-w-0 border-r border-b px-2 py-1.5 text-center font-semibold break-words",
            )}
            style={{
              gridColumn: `${group.startColumn + 2} / span ${group.capacity}`,
              gridRow: 1,
              fontSize: headerFontSize(scale),
            }}
          >
            {group.roleName}
          </div>
        ))}
        {day.timeSlots.map((slot, row) => (
          <div
            key={slot.getTime()}
            className="bg-card sticky left-0 z-20 flex flex-col items-center justify-center border-r border-b text-xs tabular-nums"
            style={{ gridColumn: 1, gridRow: row + 2 }}
          >
            <span>{formatTimePlain(slot)}</span>
            <span className="text-muted-foreground">
              {formatTimePlain(day.timeSlotEnds[row])}
            </span>
          </div>
        ))}
        {day.emptyCells.map((cell) => (
          <div
            key={`frei-${cell.column}-${cell.startRow}`}
            aria-hidden
            className={cn(HATCH_CLASS, "border-r border-b")}
            style={area(cell.column, cell.startRow, 1, cell.rowSpan)}
          />
        ))}
        {day.greyCells.map((cell) => (
          <div
            key={`grau-${cell.column}-${cell.startRow}`}
            aria-hidden
            className="bg-muted border-r border-b"
            style={area(cell.column, cell.startRow, 1, cell.rowSpan)}
          />
        ))}
        {day.blocks.map((block) => {
          const helper = helpers[block.helperId];
          return (
            <div
              key={`${block.column}-${block.startRow}`}
              className={cn(
                "border-foreground/40 z-10 m-px flex min-w-0 items-center justify-center rounded-sm border border-l-4 border-l-yellow-400 bg-yellow-50 px-1.5 py-1 dark:bg-yellow-950",
                helper.isOwn &&
                  "ring-primary bg-yellow-200 ring-2 ring-inset dark:bg-yellow-900",
                block.unconfirmed && "border-dashed",
              )}
              style={area(block.column, block.startRow, 1, block.rowSpan)}
            >
              {/* `zoom` skaliert Schrift, Bild und Abzeichen gemeinsam. */}
              <span className="min-w-0" style={{ zoom: scale }}>
                <ShiftPlanPerson
                  name={block.label}
                  helper={helper}
                  unconfirmed={block.unconfirmed}
                  scale={scale}
                />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
