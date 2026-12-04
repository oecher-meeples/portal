"use client";

import { useState, type ReactNode } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import type { ActionResult } from "@/components/ui/use-action";
import {
  useExportLocationOptions,
  type ExportLocationOptions,
} from "@/components/feature/admin-bestand/export-filter-controls";

type ExportDialogSource<C> = {
  defaults: () => C;
  read: () => C;
  store: (config: C) => void;
  run: (config: C) => Promise<ActionResult>;
};

/**
 * Zustand eines erweiterten Export-Dialogs: startet mit der auf diesem Gerät
 * gespeicherten bzw. der Standard-Konfiguration und speichert nur, wenn beim
 * Export der Haken gesetzt ist.
 */
export function useExportDialog<C>(source: ExportDialogSource<C>) {
  const [config, setConfig] = useState(source.defaults);
  const [remember, setRemember] = useState(false);
  const location = useExportLocationOptions();

  return {
    config,
    setConfig,
    remember,
    setRemember,
    locationOptions: location.options as ExportLocationOptions | null,
    async handleOpen() {
      setConfig(source.read());
      setRemember(false);
      await location.load();
    },
    async handleExport() {
      if (remember) source.store(config);
      return source.run(config);
    },
  };
}

export function ExportDialog({
  open,
  onOpenChange,
  title,
  description,
  canSubmit,
  state,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  canSubmit: boolean;
  state: {
    remember: boolean;
    setRemember: (remember: boolean) => void;
    handleOpen: () => Promise<void>;
    handleExport: () => Promise<ActionResult>;
  };
  children: ReactNode;
}) {
  return (
    <ActionDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      submitLabel="Jetzt exportieren"
      pendingLabel="Erzeuge CSV …"
      canSubmit={canSubmit}
      contentClassName="max-h-[92vh] overflow-y-auto sm:max-w-5xl"
      action={state.handleExport}
      onOpen={state.handleOpen}
    >
      {children}
      <div className="flex flex-col gap-1 border-t pt-3">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="accent-primary size-4"
            checked={state.remember}
            onChange={(event) => state.setRemember(event.target.checked)}
          />
          Konfiguration auf dem Gerät speichern?
        </label>
        <p className="text-muted-foreground text-xs">
          Gespeichert wird nur in diesem Browser; beim Abmelden ist die
          Konfiguration wieder weg.
        </p>
      </div>
    </ActionDialog>
  );
}

export function ExportPreviewSection({ children }: { children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2" aria-label="Vorschau">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Vorschau
        </h3>
        <p className="text-muted-foreground text-xs">
          Spaltenköpfe ziehen ändert die Reihenfolge in der Datei. Klick
          sortiert: aufsteigend, absteigend, aus.
        </p>
      </div>
      {children}
    </section>
  );
}
