"use client";

import { Info } from "lucide-react";
import { useDraggable } from "@dnd-kit/core";
import type { RoleColumnGroup } from "@/lib/events/shift-plan";
import { helperColorClass } from "@/lib/events/helper-colors";
import { formatTimePlain } from "@/lib/utils/format";

export type PoolMeeple = {
  helperId: string;
  isGuest: boolean;
  displayName: string;
  /** One row per (meeple, role) — a meeple available for several roles
   * appears once per role, per AC (#158). */
  roleId: string;
  /** Set once this meeple has ≥1 assignment on this day (#161) — yellow marker. */
  alreadyPlanned?: boolean;
  /** Gemeldetes Verfügbarkeitsfenster für diesen Tag — als Tooltip
   * angezeigt, sonst sieht man im Pool nicht, wann die Person tatsächlich
   * Zeit hat. */
  availabilityStartsAt: string;
  availabilityEndsAt: string;
  /** Freier Hinweis der Person (#700) — Tooltip + blaues Info-Icon. */
  comment?: string | null;
  /** Für Admins sichtbares Profilbild eines Meeples (nie bei Gästen), #828. */
  profilePictureUrl?: string | null;
};

export type PoolDragData = {
  type: "pool";
  helperId: string;
  isGuest: boolean;
  displayName: string;
  roleId: string;
  dayId: string;
};

/** Tooltip eines Pool-Eintrags: Verfügbarkeit, ggf. "bereits verplant" und
 * der Kommentar der Person (#700). */
export function poolEntryTitle(entry: PoolMeeple): string {
  const parts = [
    `Verfügbar ${formatTimePlain(entry.availabilityStartsAt)}–${formatTimePlain(entry.availabilityEndsAt)}`,
  ];
  if (entry.alreadyPlanned) {
    parts.push(`${entry.displayName} ist an diesem Tag bereits verplant.`);
  }
  if (entry.comment) parts.push(`Kommentar: ${entry.comment}`);
  return parts.join(" · ");
}

/**
 * Leiste oberhalb des Kalenders (#158): für jeden Tag alle verfügbaren
 * Meeples, in Spalten je Rolle gruppiert — dieselbe Breiten-Proportion wie
 * die Kalender-Spalten (`buildRoleColumns`), damit Pool und Kalender optisch
 * ausgerichtet sind. Farbige Rechtecke je Helfer (`helperColorClass`,
 * konsistent über Pool und spätere Zuweisung hinweg). Jedes Rechteck ist ein
 * @dnd-kit-Draggable (#159); während des Drags werden andere Vorkommen
 * derselben Person rot markiert (`activeHelperId`). Dauerhaft gelb markiert
 * (`alreadyPlanned`, #161), solange die Person an diesem Tag mindestens
 * eine Zuweisung hat.
 */
/** Alle Pool-Felder gleich groß und ohne Fill (#818): feste Breite/Höhe, lange
 * Namen werden abgeschnitten (Tooltip zeigt den vollen). */
const POOL_CHIP_SIZE = "h-7 w-36 shrink-0 grow-0";

export function HelperPoolBar({
  dayId,
  columns,
  pool,
  activeHelperId,
}: {
  dayId: string;
  columns: RoleColumnGroup[];
  pool: PoolMeeple[];
  activeHelperId: string | null;
}) {
  if (columns.length === 0) return null;

  const columnCount = columns.reduce((sum, group) => sum + group.capacity, 0);

  return (
    <div
      className="grid gap-x-0"
      style={{
        gridTemplateColumns: `5rem repeat(${columnCount}, minmax(4rem, 1fr))`,
      }}
    >
      <div />
      {columns.map((group) => {
        const forRole = pool.filter((entry) => entry.roleId === group.roleId);
        return (
          <div
            key={group.roleId}
            className="flex flex-wrap content-start gap-1 border-l p-1.5"
            style={{ gridColumn: `span ${group.capacity}` }}
          >
            {forRole.length === 0 ? (
              <span className="text-muted-foreground text-xs">
                Niemand verfügbar
              </span>
            ) : (
              forRole.map((entry) => (
                <PoolEntry
                  key={`${entry.helperId}-${entry.roleId}`}
                  dayId={dayId}
                  entry={entry}
                  isSameHelperDragging={
                    activeHelperId !== null && activeHelperId === entry.helperId
                  }
                />
              ))
            )}
          </div>
        );
      })}
    </div>
  );
}

function PoolEntry({
  dayId,
  entry,
  isSameHelperDragging,
}: {
  dayId: string;
  entry: PoolMeeple;
  /** True for every occurrence of the currently-dragged meeple, including
   * the one being dragged — the dragged node itself is hidden (DragOverlay
   * shows it instead), the others get the red "already elsewhere" marker. */
  isSameHelperDragging: boolean;
}) {
  const dragId = `pool::${dayId}::${entry.roleId}::${entry.helperId}`;
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: dragId,
    data: {
      type: "pool",
      helperId: entry.helperId,
      isGuest: entry.isGuest,
      displayName: entry.displayName,
      roleId: entry.roleId,
      dayId,
    } satisfies PoolDragData,
  });

  if (isDragging) {
    return <span ref={setNodeRef} className={`${POOL_CHIP_SIZE} opacity-0`} />;
  }

  return (
    <button
      ref={setNodeRef}
      type="button"
      {...listeners}
      {...attributes}
      title={poolEntryTitle(entry)}
      className={`${POOL_CHIP_SIZE} truncate rounded px-2 text-left text-xs font-medium ${helperColorClass(entry.helperId)} ${
        isSameHelperDragging ? "ring-2 ring-rose-500" : ""
      } ${entry.alreadyPlanned ? "ring-2 ring-amber-600 ring-offset-1" : ""}`}
    >
      {entry.displayName}
      {entry.comment && (
        <Info
          className="ml-1 inline size-3 text-sky-600 dark:text-sky-400"
          aria-label="Kommentar vorhanden"
        />
      )}
    </button>
  );
}
