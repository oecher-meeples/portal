"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { helperColorClass } from "@/lib/events/helper-colors";

export type SlotMenuOption = {
  helperId: string;
  displayName: string;
};

/**
 * Kontextmenü eines Zeitslots im Schichtplan (#826): Liste der buchbaren
 * Helfer an der Mausposition. Ein Klick auf einen Helfer fragt nach, erst
 * „Einbuchen“ bucht ihn ein. Esc oder ein Klick daneben schließt.
 */
export function SlotContextMenu({
  x,
  y,
  slotLabel,
  options,
  onBook,
  onClose,
}: {
  x: number;
  y: number;
  /** „10:00 – 12:00“ */
  slotLabel: string;
  options: SlotMenuOption[];
  onBook: (option: SlotMenuOption) => void;
  onClose: () => void;
}) {
  const [pending, setPending] = useState<SlotMenuOption | null>(null);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    function handlePointer(event: PointerEvent) {
      if (!(event.target as HTMLElement).closest("[data-slot-menu]")) onClose();
    }
    window.addEventListener("keydown", handleKey);
    window.addEventListener("pointerdown", handlePointer);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("pointerdown", handlePointer);
    };
  }, [onClose]);

  return (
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
      {pending ? (
        <>
          <p>
            <strong>{pending.displayName}</strong> von {slotLabel} einbuchen?
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => {
                onBook(pending);
                onClose();
              }}
            >
              Einbuchen
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPending(null)}
            >
              Abbrechen
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-muted-foreground text-xs">Einbuchen {slotLabel}</p>
          {options.length === 0 && (
            <p className="text-muted-foreground py-1 text-xs">
              Niemand für diesen Slot verfügbar.
            </p>
          )}
          {options.map((option) => (
            <button
              key={option.helperId}
              type="button"
              role="menuitem"
              onClick={() => setPending(option)}
              className={`rounded px-2 py-1 text-left text-xs font-medium ${helperColorClass(option.helperId)}`}
            >
              {option.displayName}
            </button>
          ))}
        </>
      )}
    </div>
  );
}
