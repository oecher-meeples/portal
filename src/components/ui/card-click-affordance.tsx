import type * as React from "react";
import { ChevronRight } from "lucide-react";

/**
 * Dauerhaft sichtbarer Klick-Hinweis (#876): gehört in jede Karte mit
 * `CARD_HOVER_CLASS`, weil Touch-Geräte keinen Hover kennen. Ragt bewusst
 * über den rechten Rand hinaus, die Karte darf deshalb nicht abschneiden
 * (siehe `ClippedCardBody`). `text-foreground`, weil `text-primary` (Gelb) auf
 * hellem Grund zu wenig Kontrast hat. `z-[1]` bleibt unter Sticky-Leisten.
 */
export function CardClickAffordance() {
  return (
    <span
      data-slot="card-click-affordance"
      className="bg-background pointer-events-none absolute top-[20%] -right-2 z-[1] flex size-6 items-center justify-center rounded-full border shadow-sm"
      aria-hidden
    >
      <ChevronRight className="text-foreground size-3.5" />
    </span>
  );
}

/** Innere Hülle für `size="flush"`-Karten mit Klick-Hinweis: übernimmt das
 * Abschneiden (Cover-Ecken, Ribbon), die Karte selbst bekommt
 * `overflow-visible`. */
export function ClippedCardBody({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden rounded-[inherit]">
      {children}
    </div>
  );
}
