"use client";

import { Info } from "lucide-react";
import { useDraggable } from "@dnd-kit/core";
import type { RoleColumnGroup } from "@/lib/events/shift-plan";
import { UtilizationDot } from "@/components/entities/utilization-dot";
import type { HelperLoad } from "@/lib/events/helper-overview";
import { useHelperEntry } from "@/components/feature/admin-events/helper-entry-context";
import { utilizationLabel } from "@/lib/events/helper-overview";
import { formatTimePlain } from "@/lib/utils/format";

export type PoolMeeple = {
  helperId: string;
  isGuest: boolean;
  displayName: string;
  /** One row per (meeple, role) — a meeple available for several roles
   * appears once per role, per AC (#158). */
  roleId: string;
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

/** Tooltip eines Pool-Eintrags: Verfügbarkeit und der Kommentar der Person (#700). */
export function poolEntryTitle(entry: PoolMeeple): string {
  const parts = [
    `Verfügbar ${formatTimePlain(entry.availabilityStartsAt)}–${formatTimePlain(entry.availabilityEndsAt)}`,
  ];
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
 * derselben Person rot markiert (`activeHelperId`). Je Rolle alphabetisch
 * sortiert (#833), zeilenweise von links nach rechts; wie ausgelastet eine
 * Person ist, zeigt der Auslastungs-Punkt.
 */
/** Alle Pool-Felder gleich groß und ohne Fill (#818): so breit wie eine
 * Schicht-Spalte, drei Textzeilen hoch (#832) — Platz für Zeilenumbrüche. */
const POOL_CHIP_SIZE = "h-12 w-full min-w-0";

export function HelperPoolBar({
  dayId,
  columns,
  pool,
  unfilteredPool = pool,
  activeHelperId,
  helperLoad,
}: {
  dayId: string;
  columns: RoleColumnGroup[];
  pool: PoolMeeple[];
  /** Pool ohne Meeple-Filter — unterscheidet „niemand verfügbar“ von „durch
   * Filter ausgeblendet“ (#968). */
  unfilteredPool?: PoolMeeple[];
  activeHelperId: string | null;
  helperLoad: HelperLoad;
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
        const forRole = pool
          .filter((entry) => entry.roleId === group.roleId)
          .sort((a, b) => a.displayName.localeCompare(b.displayName, "de"));
        return (
          <div
            key={group.roleId}
            className="border-foreground/30 grid content-start gap-2 border-l-2 p-2"
            style={{
              gridColumn: `span ${group.capacity}`,
              // So viele Spalten wie die Rolle Stellen hat (#832).
              gridTemplateColumns: `repeat(${group.capacity}, minmax(0, 1fr))`,
            }}
          >
            {forRole.length === 0 ? (
              <span
                className="text-muted-foreground text-xs"
                style={{ gridColumn: "1 / -1" }}
              >
                {unfilteredPool.some((entry) => entry.roleId === group.roleId)
                  ? "Alle verfügbaren Helfer sind durch einen Filter ausgeblendet"
                  : "Niemand verfügbar"}
              </span>
            ) : (
              forRole.map((entry) => (
                <PoolEntry
                  key={`${entry.helperId}-${entry.roleId}`}
                  dayId={dayId}
                  entry={entry}
                  helperLoad={helperLoad}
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
  helperLoad,
  isSameHelperDragging,
}: {
  dayId: string;
  entry: PoolMeeple;
  helperLoad: HelperLoad;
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

  const look = useHelperEntry(entry.helperId);
  const title = [poolEntryTitle(entry), look.title].filter(Boolean).join(" · ");

  if (isDragging) {
    return <span ref={setNodeRef} className={`${POOL_CHIP_SIZE} opacity-0`} />;
  }

  return (
    <button
      ref={setNodeRef}
      type="button"
      {...listeners}
      {...attributes}
      title={title}
      aria-label={`${entry.displayName}: ${title}`}
      style={look.style}
      className={`${POOL_CHIP_SIZE} flex flex-col justify-center gap-0.5 rounded px-1.5 text-left text-[11px] leading-tight font-medium ${look.className} ${
        isSameHelperDragging ? "ring-2 ring-rose-500" : ""
      }`}
    >
      <span className="flex items-center gap-1">
        <span className="line-clamp-2 min-w-0 flex-1 break-words">
          {entry.displayName}
          {entry.comment && (
            <Info
              className="ml-1 inline size-3 text-sky-600 dark:text-sky-400"
              aria-label="Kommentar vorhanden"
            />
          )}
        </span>
        <UtilizationDot
          minutes={helperLoad.minutesByHelper[entry.helperId] ?? 0}
          averageMinutes={helperLoad.averageMinutes}
          label={utilizationLabel(
            helperLoad.minutesByHelper[entry.helperId] ?? 0,
            helperLoad.averageMinutes,
          )}
        />
      </span>
      {look.info && (
        <span className="text-muted-foreground text-[10px] leading-none font-normal">
          {look.info.loadLabel}
        </span>
      )}
    </button>
  );
}
