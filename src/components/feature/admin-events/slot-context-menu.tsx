"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { EnlargedProfilePicture } from "@/components/entities/meeple-avatar";
import { UtilizationDot } from "@/components/entities/utilization-dot";
import type { HelperLoad } from "@/lib/events/helper-overview";
import { useHelperEntryLook } from "@/components/feature/admin-events/helper-entry-context";
import { utilizationLabel } from "@/lib/events/helper-overview";

export type SlotMenuOption = {
  helperId: string;
  displayName: string;
  /** Sichtbares Profilbild (nur Meeples), #828. */
  profilePictureUrl?: string | null;
};

const LONG_PRESS_MS = 500;

/**
 * Kontextmenü eines Zeitslots im Schichtplan (#826): Liste der buchbaren
 * Helfer an der Mausposition. Ein Klick bucht direkt ein (#828), ein
 * Longpress auf einen Helfer mit Bild öffnet dessen Profilbild in der
 * Vorschau. Sortiert nach Auslastung, die niedrigste zuerst (#833). Esc oder ein Klick daneben schließt.
 */
export function SlotContextMenu({
  x,
  y,
  slotLabel,
  options,
  helperLoad,
  filterActive = false,
  onBook,
  onClose,
}: {
  x: number;
  y: number;
  /** „10:00 – 12:00“ */
  slotLabel: string;
  options: SlotMenuOption[];
  /** Auslastung je Helfer — Punkt hinter dem Namen (#832). */
  helperLoad: HelperLoad;
  /** „Meeple über Ø ausblenden“ ist aktiv (#914). */
  filterActive?: boolean;
  onBook: (option: SlotMenuOption) => void;
  onClose: () => void;
}) {
  const lookOf = useHelperEntryLook();
  // Niedrigste Auslastung zuerst (#833), bei Gleichstand alphabetisch.
  const load = (option: SlotMenuOption) =>
    helperLoad.minutesByHelper[option.helperId] ?? 0;
  const sortedOptions = [...options].sort(
    (a, b) =>
      load(a) - load(b) || a.displayName.localeCompare(b.displayName, "de"),
  );
  const [preview, setPreview] = useState<SlotMenuOption | null>(null);
  const previewOpen = useRef(false);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);

  useEffect(() => {
    previewOpen.current = preview !== null;
  }, [preview]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !previewOpen.current) onClose();
    }
    function handlePointer(event: PointerEvent) {
      if (previewOpen.current) return;
      if (!(event.target as HTMLElement).closest("[data-slot-menu]")) onClose();
    }
    window.addEventListener("keydown", handleKey);
    window.addEventListener("pointerdown", handlePointer);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("pointerdown", handlePointer);
    };
  }, [onClose]);

  function startLongPress(option: SlotMenuOption) {
    longPressed.current = false;
    if (!option.profilePictureUrl) return;
    longPressTimer.current = setTimeout(() => {
      longPressed.current = true;
      setPreview(option);
    }, LONG_PRESS_MS);
  }

  function cancelLongPress() {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
    longPressTimer.current = null;
  }

  return (
    <>
      <div
        data-slot-menu
        role="menu"
        aria-label={`Helfer für ${slotLabel} einbuchen`}
        className="bg-popover text-popover-foreground fixed z-50 flex max-h-72 w-60 flex-col gap-1 overflow-y-auto rounded-md border p-2 text-sm shadow-md"
        style={{
          left: Math.min(x, window.innerWidth - 250),
          top: Math.min(y, window.innerHeight - 300),
        }}
      >
        <p className="text-muted-foreground text-xs">Einbuchen {slotLabel}</p>
        {options.length === 0 && filterActive && (
          <p
            role="alert"
            className="text-xs text-amber-700 dark:text-amber-400"
          >
            Hinweis: Der Filter „Meeple über Ø-Auslastung ausblenden“ ist aktiv
            und blendet möglicherweise passende Helfer aus.
          </p>
        )}
        {options.length === 0 && (
          <p className="text-muted-foreground py-1 text-xs">
            Niemand für diesen Slot verfügbar.
          </p>
        )}
        {sortedOptions.map((option) => (
          <button
            key={option.helperId}
            type="button"
            role="menuitem"
            onPointerDown={() => startLongPress(option)}
            onPointerUp={cancelLongPress}
            onPointerLeave={cancelLongPress}
            onContextMenu={(event) => event.preventDefault()}
            onClick={() => {
              // Ein Longpress öffnet nur die Vorschau, es bucht nicht.
              if (longPressed.current) {
                longPressed.current = false;
                return;
              }
              onBook(option);
              onClose();
            }}
            className={`flex items-center gap-2 rounded px-2 py-1 text-left text-xs font-medium ${lookOf(option.helperId).className}`}
            style={lookOf(option.helperId).style}
            title={lookOf(option.helperId).title}
          >
            {option.profilePictureUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- Blob-URL, kein next/image nötig (wie meeple-avatar.tsx)
              <img
                src={option.profilePictureUrl}
                alt=""
                draggable={false}
                className="size-5 shrink-0 rounded-full object-cover"
              />
            )}
            {option.displayName}
            {lookOf(option.helperId).info && (
              <span className="text-muted-foreground ml-auto text-[10px] font-normal">
                {lookOf(option.helperId).info?.loadLabel}
              </span>
            )}
            <UtilizationDot
              minutes={helperLoad.minutesByHelper[option.helperId] ?? 0}
              averageMinutes={helperLoad.averageMinutes}
              label={utilizationLabel(
                helperLoad.minutesByHelper[option.helperId] ?? 0,
                helperLoad.averageMinutes,
              )}
            />
          </button>
        ))}
      </div>
      <Dialog
        open={preview !== null}
        onOpenChange={(open) => {
          if (!open) setPreview(null);
        }}
      >
        <DialogContent className="w-fit p-1">
          {preview?.profilePictureUrl && (
            <EnlargedProfilePicture
              url={preview.profilePictureUrl}
              name={preview.displayName}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
