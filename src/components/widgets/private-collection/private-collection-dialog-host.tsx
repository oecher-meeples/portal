"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { StopRowNavigation } from "@/components/ui/stop-row-navigation";
import { PrivateCollectionDialog } from "@/components/widgets/private-collection/private-collection-dialog";
import type { OwnPrivateCollectionDialogData } from "@/lib/ludothek/own-private-collection-dialog-data";

/**
 * Öffnen/Schließen des `PrivateCollectionDialog` samt Refresh beim Schließen
 * (#927) — geteilt von der Profilkarte „Meine privaten Spiele“ und der
 * Dashboard-Card „Meine Spiele“. Bearbeitungen im Dialog werden dort lokal
 * nachgeführt; die Serverdaten (Zähler auf der Karte) laden wir erst beim
 * Schließen neu — ein Refresh bei offenem Dialog ließ dessen Schließen-Button
 * ausfallen.
 */
export function usePrivateCollectionDialog() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const dirtyRef = useRef(false);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next && dirtyRef.current) {
      dirtyRef.current = false;
      router.refresh();
    }
  }

  return {
    open,
    openDialog: () => setOpen(true),
    dialogProps: {
      open,
      onOpenChange,
      onChanged: () => {
        dirtyRef.current = true;
      },
    },
  };
}

/** Der Dialog selbst, in `StopRowNavigation`: Die Karte ist klickbar
 * (`openDialog`), `DialogContent` rendert zwar per Portal außerhalb der Karte
 * im DOM, bleibt im React-Baum aber ihr Kind — ein Klick darin bubbelt sonst
 * zur Karte hoch und öffnet den Dialog sofort wieder (nur Esc schloss ihn). */
export function PrivateCollectionDialogHost({
  dialogProps,
  data,
}: {
  dialogProps: ReturnType<typeof usePrivateCollectionDialog>["dialogProps"];
  data: OwnPrivateCollectionDialogData;
}) {
  return (
    <StopRowNavigation>
      <PrivateCollectionDialog
        {...dialogProps}
        entries={data.entries}
        nextEvent={data.nextEvent}
        ownOffers={data.ownOffers}
      />
    </StopRowNavigation>
  );
}
