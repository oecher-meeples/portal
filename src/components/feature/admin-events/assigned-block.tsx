"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CircleAlert, TriangleAlert, X } from "lucide-react";
import {
  exceedsRecommendedShiftLength,
  MAX_UNBROKEN_SHIFT_HOURS,
} from "@/lib/events/shift-plan";
import { isWithinAvailability } from "@/lib/events/booking-availability";
import { shortHelperName } from "@/lib/events/helper-short-name";
import { formatTimePlain } from "@/lib/utils/format";
import { useHelperEntry } from "@/components/feature/admin-events/helper-entry-context";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils/cn";
import type { PlanBooking } from "@/lib/events/shift-plan-types";

/** Höhe einer Schicht-Zeile im Schichtplan-Grid (#768) — Grid und Drag-
 * Rechnung teilen sich diesen Wert. */
export const SHIFT_ROW_HEIGHT_PX = 112;

type ResizeEdge = "top" | "bottom" | "move";

/**
 * Ein zugewiesener Zeitblock im Schichtplan-Kalender. Fokussierbar
 * (Entf/Rücktaste entfernt die Zuweisung, #161); bei Fokus erscheinen
 * Outlook-artige Griffpunkte oben/unten, mit denen sich der Block strecken/
 * stauchen lässt (#160) — z. B. um eine Pause für den Helfer einzuplanen —
 * sowie ein sichtbarer Entfernen-Button oben links, da die Tastatur-Abkürzung
 * allein nicht auffindbar genug war. Der Block selbst lässt sich zudem als
 * Ganzes innerhalb seiner Rollen-Spalte frei verschieben (gleiche Dauer,
 * andere Startzeit), statt nur über die beiden Kanten gestreckt/gestaucht
 * zu werden. Serverseitige Validierung (Verfügbarkeits-Grenze,
 * Überschneidung) läuft über dieselbe `assignShiftBooking`-Funktion wie die
 * erste Zuweisung.
 */
export function AssignedBlock({
  booking,
  gridColumn,
  columnStart,
  columnCount,
  rowStart,
  rowEnd,
  maxRow,
  rowHeightPx,
  zoomScale = 1,
  boundaries,
  onUnassign,
  onResize,
  onMove,
}: {
  booking: PlanBooking;
  gridColumn: number;
  /** Erste Spaltenlinie der Rollen-Spaltengruppe (`group.startColumn + 2`). */
  columnStart: number;
  /** Stellenzahl der Rolle — Anzahl der Spalten, innerhalb derer sich der
   * Block per Drag verschieben lässt (#Schichtplan-Grid-Spaltenwechsel). */
  columnCount: number;
  rowStart: number;
  rowEnd: number;
  /** One past the last valid row line (`boundaries.length + 1`). */
  maxRow: number;
  /** Aktuelle Zeilenhöhe — Drag-Rechnung und Skalierung von Schrift/Bild (#834). */
  rowHeightPx: number;
  /** Pinch-Zoom (#1053): kürzt den Namen, solange der Block nicht fokussiert ist. */
  zoomScale?: number;
  /** Schichtgrenzen des Tages (#768) — Zeilenlinie `n` liegt auf
   * `boundaries[n - 2]`; Resize/Verschieben rasten darauf ein. */
  boundaries: Date[];
  onUnassign: (booking: PlanBooking) => void;
  onResize: (booking: PlanBooking, startsAt: Date, endsAt: Date) => void;
  onMove: (
    booking: PlanBooking,
    startsAt: Date,
    endsAt: Date,
    slotIndex: number,
  ) => void;
}) {
  const [focused, setFocused] = useState(false);
  const look = useHelperEntry(booking.helperId);
  const [drag, setDrag] = useState<{
    edge: ResizeEdge;
    startY: number;
    startX: number;
    liveStart: number;
    liveEnd: number;
    liveSlot: number;
    columnWidthPx: number;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef(drag);
  useEffect(() => {
    dragRef.current = drag;
  }, [drag]);

  const slot = gridColumn - columnStart;
  // Name und Bild skalieren mit der Zeilenhöhe (#834); 1 = Standardhöhe.
  const scale = rowHeightPx / SHIFT_ROW_HEIGHT_PX;
  const fontSize = Math.min(20, Math.max(8, 12 * scale));
  const avatarPx = Math.min(120, Math.max(20, 56 * scale));

  useEffect(() => {
    if (!drag) return;

    function handleMove(pointerEvent: PointerEvent) {
      const current = dragRef.current;
      if (!current) return;
      const deltaRows = Math.round(
        (pointerEvent.clientY - current.startY) / rowHeightPx,
      );
      if (current.edge === "top") {
        const next = Math.min(
          Math.max(rowStart + deltaRows, 2),
          current.liveEnd - 1,
        );
        setDrag({ ...current, liveStart: next });
      } else if (current.edge === "bottom") {
        const next = Math.max(
          Math.min(rowEnd + deltaRows, maxRow),
          current.liveStart + 1,
        );
        setDrag({ ...current, liveEnd: next });
      } else {
        // move: beide Kanten wandern gemeinsam (Dauer bleibt konstant),
        // dazu horizontal die Spalte innerhalb derselben Rollen-Gruppe.
        const duration = rowEnd - rowStart;
        const nextStart = Math.min(
          Math.max(rowStart + deltaRows, 2),
          maxRow - duration,
        );
        const deltaCols = Math.round(
          (pointerEvent.clientX - current.startX) / current.columnWidthPx,
        );
        const nextSlot = Math.min(
          Math.max(slot + deltaCols, 0),
          columnCount - 1,
        );
        setDrag({
          ...current,
          liveStart: nextStart,
          liveEnd: nextStart + duration,
          liveSlot: nextSlot,
        });
      }
    }

    // #1053: ein zweiter Finger beginnt eine Zoom-Geste — nichts verschieben.
    function handleCancel() {
      dragRef.current = null;
      setDrag(null);
    }
    function handleExtraPointer(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerType === "touch" && !pointerEvent.isPrimary) {
        handleCancel();
      }
    }

    function handleUp() {
      const current = dragRef.current;
      setDrag(null);
      if (!current) return;

      if (current.edge === "move") {
        if (
          current.liveStart === rowStart &&
          current.liveEnd === rowEnd &&
          current.liveSlot === slot
        ) {
          return;
        }
        onMove(
          booking,
          boundaries[current.liveStart - 2],
          boundaries[current.liveEnd - 2],
          current.liveSlot,
        );
        return;
      }

      if (current.liveStart === rowStart && current.liveEnd === rowEnd) return;
      onResize(
        booking,
        boundaries[current.liveStart - 2],
        boundaries[current.liveEnd - 2],
      );
    }

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointerdown", handleExtraPointer);
    window.addEventListener("pointercancel", handleCancel);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointerdown", handleExtraPointer);
      window.removeEventListener("pointercancel", handleCancel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rowStart/rowEnd/maxRow/boundaries/slot/columnCount are stable per render pass
  }, [drag !== null]);

  const displayStart = drag?.liveStart ?? rowStart;
  const displayEnd = drag?.liveEnd ?? rowEnd;
  const displaySlot = drag?.liveSlot ?? slot;
  const confirmed = booking.confirmedAt !== null;
  const tooLong = exceedsRecommendedShiftLength(
    new Date(booking.startsAt),
    new Date(booking.endsAt),
  );

  // #684: Verfügbarkeit wurde nachträglich verkürzt/zurückgezogen — die
  // Buchung bleibt bestehen, wird aber markiert (nicht blockierend).
  const availability =
    booking.availabilityStartsAt && booking.availabilityEndsAt
      ? {
          startsAt: new Date(booking.availabilityStartsAt),
          endsAt: new Date(booking.availabilityEndsAt),
        }
      : null;
  const outsideAvailability = !isWithinAvailability(
    { startsAt: new Date(booking.startsAt), endsAt: new Date(booking.endsAt) },
    availability,
  );
  const outsideHint = availability
    ? `Außerhalb der gemeldeten Verfügbarkeit (${formatTimePlain(availability.startsAt)}–${formatTimePlain(availability.endsAt)})`
    : "Keine Verfügbarkeit gemeldet";

  // Kein Factory-Muster (`edge => event => …`) — der Linter kann sonst nicht
  // ausschließen, dass der Ref-Zugriff synchron beim Rendern passiert (er tut
  // es nicht, nur beim tatsächlichen Pointerdown). Direkt aufgerufen aus den
  // drei Handlern unten, die selbst nur Funktionsliterale sind.
  function beginDrag(edge: ResizeEdge, pointerEvent: React.PointerEvent) {
    pointerEvent.preventDefault();
    pointerEvent.stopPropagation();
    // preventDefault unterdrückt hier auch den nativen Fokus-auf-Mousedown
    // (nötig, damit der Löschen-Button nicht vorzeitig verschwindet, siehe
    // unten) — also für "move" (Klick direkt auf den Block, ohne eigenes
    // Griffelement) selbst nachholen, sonst bliebe er unfokussiert.
    containerRef.current?.focus();
    const columnWidthPx =
      containerRef.current?.getBoundingClientRect().width ?? 64;
    setDrag({
      edge,
      startY: pointerEvent.clientY,
      startX: pointerEvent.clientX,
      liveStart: rowStart,
      liveEnd: rowEnd,
      liveSlot: slot,
      columnWidthPx,
    });
  }

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="button"
      aria-label={`${booking.displayName} — ${confirmed ? "bestätigt" : "unbestätigt"} — Entf zum Entfernen, Ziehen zum Verschieben`}
      title={[
        confirmed ? "Bestätigt" : "Unbestätigt",
        tooLong
          ? `über ${MAX_UNBROKEN_SHIFT_HOURS}h am Stück, Pause einplanen`
          : null,
        outsideAvailability ? outsideHint : null,
      ]
        .filter(Boolean)
        .join(" — ")}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPointerDown={(pointerEvent) => beginDrag("move", pointerEvent)}
      onKeyDown={(keyEvent) => {
        if (keyEvent.key === "Delete" || keyEvent.key === "Backspace") {
          keyEvent.preventDefault();
          onUnassign(booking);
        }
      }}
      className={cn(
        "focus-visible:ring-ring relative m-0.5 cursor-grab rounded px-1.5 py-1 text-xs font-medium outline-none focus-visible:ring-2",
        look.className,
        !confirmed && "border-foreground/50 border-2 border-dashed",
        tooLong && "ring-2 ring-amber-600",
      )}
      style={{
        ...look.style,
        gridColumn: columnStart + displaySlot,
        gridRow: `${displayStart} / ${displayEnd}`,
        fontSize,
      }}
    >
      {confirmed && !focused && (
        <Check className="absolute top-0.5 right-0.5 size-3" />
      )}
      {outsideAvailability && (
        <CircleAlert
          aria-label={outsideHint}
          className={cn(
            "absolute top-0.5 size-3.5 text-red-600",
            focused ? "right-6" : "right-4",
          )}
        />
      )}
      {tooLong && (
        <TriangleAlert className="absolute right-0.5 bottom-0.5 size-3 text-amber-700" />
      )}
      {/* Name immer mittig; mit Profilbild (Meeples, #824) darüber das Bild.
       * Kein MeepleAvatar — dessen Vergrößern-Klick kollidiert mit dem Drag. */}
      <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
        {booking.profilePictureUrl && (
          <Avatar size="md" style={{ width: avatarPx, height: avatarPx }}>
            <AvatarImage
              src={booking.profilePictureUrl}
              alt={booking.displayName}
              draggable={false}
            />
            <AvatarFallback>{booking.displayName.slice(0, 1)}</AvatarFallback>
          </Avatar>
        )}
        <span className="max-w-full break-words">
          {focused
            ? booking.displayName
            : shortHelperName(booking.displayName, zoomScale)}
        </span>
      </div>
      {focused && (
        <>
          <div
            onPointerDown={(pointerEvent) => beginDrag("top", pointerEvent)}
            className="bg-foreground/40 absolute inset-x-0 top-0 h-1.5 cursor-ns-resize"
          />
          <div
            onPointerDown={(pointerEvent) => beginDrag("bottom", pointerEvent)}
            className="bg-foreground/40 absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize"
          />
          <button
            type="button"
            aria-label={`${booking.displayName} entfernen`}
            title="Zuweisung entfernen"
            // pointerdown statt onClick + preventDefault: ein <button> nimmt
            // sonst beim Mousedown den Fokus, das Elternelement blurt, sein
            // {focused && …} entfernt diesen Button noch vor dem Klick aus
            // dem DOM — der Klick verpufft (Bugreport "Löschen blockiert").
            // Dasselbe Muster wie bei den Resize-Griffen oben.
            onPointerDown={(pointerEvent) => {
              pointerEvent.preventDefault();
              pointerEvent.stopPropagation();
              onUnassign(booking);
            }}
            className="bg-background/80 hover:bg-destructive hover:text-destructive-foreground absolute top-0.5 right-0.5 flex size-5 items-center justify-center rounded-full"
          >
            <X className="size-3.5" />
          </button>
        </>
      )}
    </div>
  );
}
