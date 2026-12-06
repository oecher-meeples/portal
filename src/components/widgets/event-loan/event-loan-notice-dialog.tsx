"use client";

import { useEffect, useState } from "react";
import {
  LoanHintDialog,
  useLoanHint,
} from "@/components/widgets/loan-hint/loan-hint-dialog";
import { eventLoanNoticeAction } from "@/lib/events/event-loan-actions";
import type { EventLoanTarget } from "@/lib/events/event-loan-open";

/** So lange steht der Name des gescannten Spiels über dem Kamerabild. */
const TITLE_FLASH_MS = 2000;

/**
 * Rückfrage vor jeder Event-Buchung (#1037), geteilt von Verleih-Tab und
 * Spieledetailseite: der Hinweisdialog der Ausleihe plus der kurz
 * eingeblendete Spielname über dem Kamerabild.
 */
export function useEventLoanNotice(eventId: string) {
  const [flash, setFlash] = useState<string | null>(null);
  const hint = useLoanHint();

  useEffect(() => {
    if (!flash) return;
    const timeout = window.setTimeout(() => setFlash(null), TITLE_FLASH_MS);
    return () => window.clearTimeout(timeout);
  }, [flash]);

  async function confirm(target: EventLoanTarget): Promise<boolean> {
    const result = await eventLoanNoticeAction(eventId, target);
    const notice = "value" in result ? result.value : undefined;
    if (!notice) throw new Error(result.error ?? "Unbekannter Fehler.");
    setFlash(notice.title);
    const ok = await hint.ask(notice);
    if (!ok) setFlash(null);
    return ok;
  }

  return {
    confirm,
    /** Scanpause samt Text für den `CodeScanner`. */
    scanLabel: hint.dialog.pending?.hint.title ?? flash,
    dialog: hint.dialog,
  };
}

export const EventLoanNoticeDialog = LoanHintDialog;
