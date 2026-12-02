"use client";

import { createContext, useContext, type CSSProperties } from "react";
import {
  helperEntryStyle,
  type HelperEntryStyle,
} from "@/lib/events/helper-entry-style";
import type { HelperLoad } from "@/lib/events/helper-overview";

type HelperEntryContextValue = { load: HelperLoad; dayDate: string } | null;

const HelperEntryContext = createContext<HelperEntryContextValue>(null);

/** Stellt Auslastung und den angezeigten Tag für alle Helfer-Einträge des
 * Schichtplans bereit (Pool, Kalender-Blöcke, Slot-Menü, Listenrollen,
 * DragOverlay), damit sie ohne Prop-Drilling dieselbe Farblogik nutzen (#916). */
export function HelperEntryProvider({
  load,
  dayDate,
  children,
}: {
  load: HelperLoad;
  dayDate: string;
  children: React.ReactNode;
}) {
  return (
    <HelperEntryContext.Provider value={{ load, dayDate }}>
      {children}
    </HelperEntryContext.Provider>
  );
}

type HelperEntryLook = {
  className: string;
  style: CSSProperties;
  title: string | undefined;
  info: HelperEntryStyle | null;
};

/** Rahmen (1 px in der Grundfarbe), Füllung und Tooltip je Helfer — als
 * Funktion, damit auch Listen (Slot-Menü) sie ohne Hook-in-Schleife nutzen
 * können. Ohne Provider oder ohne Verfügbarkeit am Tag bleibt der Eintrag
 * neutral. */
export function useHelperEntryLook(): (helperId: string) => HelperEntryLook {
  const context = useContext(HelperEntryContext);
  return (helperId) => {
    const info = context
      ? helperEntryStyle(context.load, helperId, context.dayDate)
      : null;
    if (!info) {
      return {
        className: "border border-border bg-muted/40",
        style: {},
        title: undefined,
        info: null,
      };
    }
    return {
      className: "border",
      style: { borderColor: info.borderColor, background: info.background },
      title: info.label,
      info,
    };
  };
}

export function useHelperEntry(helperId: string): HelperEntryLook {
  return useHelperEntryLook()(helperId);
}

/** Der gezogene Helfer — gleiche Farblogik wie Pool und Kalender (#916). */
export function HelperDragChip({
  helperId,
  displayName,
}: {
  helperId: string;
  displayName: string;
}) {
  const look = useHelperEntry(helperId);
  return (
    <span
      style={look.style}
      className={`rounded px-2 py-1 text-xs font-medium shadow-lg ${look.className}`}
    >
      {displayName}
    </span>
  );
}
