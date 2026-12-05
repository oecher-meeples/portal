"use client";

import { Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFocusMode } from "@/components/ui/use-focus-mode";

/** Schalter für den Fokusmodus (#587). Hält den Zustand selbst — verschwindet
 * die Seite, endet der Modus. Ab `md` unsichtbar. */
export function FocusModeButton() {
  const focusMode = useFocusMode();
  if (!focusMode.available) return null;
  return (
    <Button
      variant="outline"
      size="icon"
      className="shrink-0"
      aria-label={
        focusMode.active ? "Fokusmodus beenden" : "Fokusmodus starten"
      }
      aria-pressed={focusMode.active}
      onClick={focusMode.toggle}
    >
      {focusMode.active ? (
        <Minimize2 className="size-4" />
      ) : (
        <Maximize2 className="size-4" />
      )}
    </Button>
  );
}
