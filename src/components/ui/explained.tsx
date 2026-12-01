"use client";

import {
  useEffect,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { Tooltip } from "@/components/ui/tooltip";
import { useLongPress } from "@/components/ui/use-long-press";

/** So lange bleibt eine per Longpress geöffnete Erklärung stehen. */
const TOUCH_VISIBLE_MS = 5000;

/**
 * Erklärung zu einem Button: am Desktop als Tooltip (Hover und Fokus), auf
 * Touch-Geräten per Longpress (#853). Ein Longpress löst die Aktion nicht
 * aus, kurzes Antippen verhält sich wie ohne diesen Wrapper.
 */
export function Explained({
  text,
  children,
  className = "inline-flex",
}: {
  text: ReactNode;
  children: ReactElement;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [heldOpen, setHeldOpen] = useState(false);
  const { consumeFired, handlers } = useLongPress(() => setHeldOpen(true));

  useEffect(() => {
    if (!heldOpen) return;
    const timer = setTimeout(() => setHeldOpen(false), TOUCH_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [heldOpen]);

  function handlePointerDown(event: PointerEvent) {
    setHeldOpen(false);
    // Die Maus hat Hover — ein langer Mausklick bleibt ein Klick.
    if (event.pointerType !== "mouse") handlers.onPointerDown();
  }

  function swallowClickAfterLongPress(event: MouseEvent) {
    if (!consumeFired()) return;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <Tooltip content={text} open={open || heldOpen} onOpenChange={setOpen}>
      <span
        // Kein Kontextmenü und keine Textauswahl beim langen Drücken.
        className={`${className} select-none [-webkit-touch-callout:none]`}
        onPointerDown={handlePointerDown}
        onPointerUp={handlers.onPointerUp}
        onPointerLeave={handlers.onPointerLeave}
        onPointerCancel={handlers.onPointerCancel}
        onClickCapture={swallowClickAfterLongPress}
        onContextMenu={(event) => event.preventDefault()}
      >
        {children}
      </span>
    </Tooltip>
  );
}
