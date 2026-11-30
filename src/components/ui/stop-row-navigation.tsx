"use client";

import type { ReactNode } from "react";

/**
 * Wraps admin controls placed inside a row/card that's itself a `Link` —
 * stops the click from bubbling into it so opening a dialog or menu doesn't
 * also navigate away. Shared by the grid, list and compact row overlays.
 *
 * React-Events laufen den React-Baum hoch, also auch aus per Portal
 * gerenderten Dialogen. `preventDefault()` gilt deshalb nur für Ziele, die im
 * DOM innerhalb des Wrappers liegen — sonst ließen sich Checkboxen in den
 * Dialogen nicht umschalten (#851).
 */
export function StopRowNavigation({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      onClick={(event) => {
        if (event.currentTarget.contains(event.target as Node)) {
          event.preventDefault();
        }
        event.stopPropagation();
      }}
      className={className}
    >
      {children}
    </div>
  );
}
