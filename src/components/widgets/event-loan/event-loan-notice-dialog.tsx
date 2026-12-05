"use client";

import { useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { eventLoanNoticeAction } from "@/lib/events/event-loan-actions";
import {
  hasEventLoanWarning,
  type EventLoanDirection,
  type EventLoanNotice,
} from "@/lib/events/event-loan-notice-types";
import type { EventLoanTarget } from "@/lib/events/event-loan-open";
import { formatDateTime } from "@/lib/utils/format";

/** So lange steht der Name des gescannten Spiels über dem Kamerabild. */
const TITLE_FLASH_MS = 2000;

type Pending = {
  notice: EventLoanNotice;
  answer: (ok: boolean) => void;
};

/**
 * Rückfrage vor jeder Event-Buchung (#1037), geteilt von Verleih-Tab und
 * Spieledetailseite: merkt sich den Spielnamen kurz und hält bei Hinweisen die
 * Buchung an, bis „OK“ oder „Abbrechen“ fällt.
 */
export function useEventLoanNotice(eventId: string) {
  const [flash, setFlash] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    if (!flash) return;
    const timeout = window.setTimeout(() => setFlash(null), TITLE_FLASH_MS);
    return () => window.clearTimeout(timeout);
  }, [flash]);

  async function confirm(
    target: EventLoanTarget,
    direction: EventLoanDirection,
  ): Promise<boolean> {
    const result = await eventLoanNoticeAction(eventId, target, direction);
    const notice = "value" in result ? result.value : undefined;
    if (!notice) throw new Error(result.error ?? "Unbekannter Fehler.");
    setFlash(notice.title);
    if (!hasEventLoanWarning(notice)) return true;
    return new Promise((resolve) =>
      setPending({
        notice,
        answer: (ok) => {
          setPending(null);
          setFlash(null);
          resolve(ok);
        },
      }),
    );
  }

  return {
    confirm,
    /** Scanpause samt Text für den `CodeScanner`. */
    scanLabel: pending?.notice.title ?? flash,
    dialog: { pending },
  };
}

/** Ohne `onOpenChange` und Schließen-Knopf: weder Escape noch Klick daneben
 * schließen die Meldung. */
export function EventLoanNoticeDialog({
  pending,
}: {
  pending: Pending | null;
}) {
  if (!pending) return null;
  const { title, appRequired, completeness } = pending.notice;
  return (
    <Dialog open>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Bitte vor der Buchung beachten.</DialogDescription>
        </DialogHeader>
        {appRequired && (
          <div className="flex flex-col gap-1 rounded-md border p-3">
            <p className="flex items-center gap-2 font-semibold">
              <Smartphone className="size-4" />
              App erforderlich
            </p>
            {appRequired.message && <p>{appRequired.message}</p>}
          </div>
        )}
        {completeness && (
          <div className="flex flex-col gap-1 rounded-md border p-3">
            <p className="font-semibold">Vollständigkeit</p>
            {completeness.checkPending && (
              <p>Seit der letzten Ausleihe noch nicht geprüft.</p>
            )}
            {completeness.lastCheck && (
              <p className="text-muted-foreground">
                Letzte Prüfung{" "}
                {formatDateTime(completeness.lastCheck.checkedAt)}:{" "}
                {completeness.lastCheck.resultLabel}
              </p>
            )}
            {completeness.remark && <p>{completeness.remark}</p>}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => pending.answer(false)}>
            Abbrechen
          </Button>
          <Button onClick={() => pending.answer(true)}>OK</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
