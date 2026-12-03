"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BestandExportDialog } from "@/components/feature/admin-bestand/bestand-export-dialog";
import { runBestandExport } from "@/components/feature/admin-bestand/bestand-export-run";
import { readStoredBestandExportConfig } from "@/lib/ludothek/bestand-export-config";

/**
 * Splitbutton des Bestands-Exports (#905): „CSV-Export“ exportiert sofort, mit
 * der auf diesem Gerät gespeicherten Konfiguration, sonst mit der Standard-
 * Konfiguration. Der Pfeil öffnet den erweiterten Export.
 */
export function BestandExportButton() {
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <>
      <div className="inline-flex">
        <ActionButton
          action={() => runBestandExport(readStoredBestandExportConfig())}
          variant="outline"
          className="rounded-r-none"
          pendingLabel="Erzeuge CSV …"
        >
          CSV-Export
        </ActionButton>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="outline"
                size="icon"
                className="rounded-l-none border-l-0"
              >
                <ChevronDown className="size-4" />
                <span className="sr-only">Weitere Export-Optionen</span>
              </Button>
            }
          />
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setDialogOpen(true)}>
              Erweiterter Export
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {/* Außerhalb des Menüs, siehe Tippsuche-Hinweis in `GameActionsMenu`. */}
      <BestandExportDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </>
  );
}
