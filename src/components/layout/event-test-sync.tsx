"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  restoreEventTestCookie,
  writeEventTestFlag,
} from "@/lib/events/event-test-flag";

/**
 * Client-Teil des Event-Test-Banners (#742): stellt ein fehlendes Cookie aus
 * `localStorage` wieder her (überlebt Logout/Cookie-Verlust) und räumt Cookie
 * und `localStorage`, wenn das Event gelöscht wurde.
 */
export function EventTestSync({
  title,
  stale,
}: {
  title: string | null;
  stale: boolean;
}) {
  const router = useRouter();

  useEffect(() => {
    if (stale) {
      writeEventTestFlag(null);
      router.refresh();
    } else if (title === null && restoreEventTestCookie()) {
      router.refresh();
    }
  }, [title, stale, router]);

  if (title === null) return null;
  return (
    <div
      role="status"
      className="bg-warning text-warning-foreground px-4 py-1.5 text-center text-sm font-medium"
    >
      Event-Test aktiv — „{title}“ gilt als laufend (nur in diesem Browser)
    </div>
  );
}
