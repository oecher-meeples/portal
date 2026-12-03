"use client";

import { useEffect, useState } from "react";

export const MIN_ROW_HEIGHT_PX = 48;
export const MAX_ROW_HEIGHT_PX = 240;

/**
 * Griff am unteren Rand der Schichtplan-Tabelle (#834): Cursor wechselt zu
 * „ns-resize“, Ziehen vergrößert oder verkleinert die Tabelle in der Höhe. Die
 * Zeilenhöhe folgt der Zugstrecke (verteilt auf alle Zeilen); Namen und Bilder
 * skalieren in den Blöcken mit.
 */
export function RowHeightHandle({
  rowHeight,
  rowCount,
  onChange,
}: {
  rowHeight: number;
  rowCount: number;
  onChange: (rowHeight: number) => void;
}) {
  const [drag, setDrag] = useState<{
    startY: number;
    startHeight: number;
  } | null>(null);

  useEffect(() => {
    if (!drag) return;
    function handleMove(event: PointerEvent) {
      const delta = (event.clientY - drag!.startY) / Math.max(rowCount, 1);
      onChange(
        Math.min(
          MAX_ROW_HEIGHT_PX,
          Math.max(MIN_ROW_HEIGHT_PX, drag!.startHeight + delta),
        ),
      );
    }
    function handleUp() {
      setDrag(null);
    }
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur beim Start/Ende eines Zugs neu anbinden
  }, [drag !== null]);

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label="Höhe der Schichtplan-Tabelle ändern"
      title="Ziehen, um die Tabelle höher oder niedriger zu machen"
      onPointerDown={(event) => {
        event.preventDefault();
        setDrag({ startY: event.clientY, startHeight: rowHeight });
      }}
      className="group flex h-3 cursor-ns-resize touch-none items-center justify-center select-none"
    >
      <span className="bg-border group-hover:bg-foreground/40 h-1 w-12 rounded-full transition-colors" />
    </div>
  );
}
