"use client";

import { useEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/components/ui/use-media-query";

const MIN_SCALE = 0.4;
const MAX_SCALE = 1.5;

function distance(touches: TouchList) {
  return Math.hypot(
    touches[0].clientX - touches[1].clientX,
    touches[0].clientY - touches[1].clientY,
  );
}

/**
 * Zwei-Finger-Zoom über einem Element (#1053), nur auf Touch-Geräten.
 * `attach` als `ref` an den Scroll-Container hängen und ihm `touchAction` geben: ein Finger scrollt
 * weiter nativ, zwei Finger ändern `scale` statt die Seite zu zoomen.
 */
export function usePinchZoom() {
  const enabled = useMediaQuery("(pointer: coarse)");
  const [scale, setScale] = useState(1);
  const [element, setElement] = useState<HTMLElement | null>(null);
  const scaleRef = useRef(scale);
  useEffect(() => {
    scaleRef.current = scale;
  }, [scale]);

  useEffect(() => {
    if (!element || !enabled) return;
    let start: { distance: number; scale: number } | null = null;

    function handleStart(event: TouchEvent) {
      if (event.touches.length !== 2) return;
      start = { distance: distance(event.touches), scale: scaleRef.current };
    }
    function handleMove(event: TouchEvent) {
      if (!start || event.touches.length !== 2) return;
      event.preventDefault();
      const next = (start.scale * distance(event.touches)) / start.distance;
      setScale(Math.min(MAX_SCALE, Math.max(MIN_SCALE, next)));
    }
    function handleEnd(event: TouchEvent) {
      if (event.touches.length < 2) start = null;
    }

    element.addEventListener("touchstart", handleStart, { passive: true });
    element.addEventListener("touchmove", handleMove, { passive: false });
    element.addEventListener("touchend", handleEnd);
    element.addEventListener("touchcancel", handleEnd);
    return () => {
      element.removeEventListener("touchstart", handleStart);
      element.removeEventListener("touchmove", handleMove);
      element.removeEventListener("touchend", handleEnd);
      element.removeEventListener("touchcancel", handleEnd);
    };
  }, [element, enabled]);

  return {
    attach: setElement,
    scale,
    enabled,
    touchAction: enabled ? ("pan-x pan-y" as const) : undefined,
  };
}
