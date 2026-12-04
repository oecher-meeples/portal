"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ActionResult } from "@/components/ui/use-action";

/**
 * Splitbutton der CSV-Exporte (#905, #1025): „CSV-Export“ exportiert sofort,
 * der Pfeil öffnet den erweiterten Export.
 */
export function ExportSplitButton({
  onDirectExport,
  renderDialog,
}: {
  onDirectExport: () => Promise<ActionResult>;
  renderDialog: (
    open: boolean,
    onOpenChange: (open: boolean) => void,
  ) => ReactNode;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <>
      <div className="inline-flex">
        <ActionButton
          action={onDirectExport}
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
      {renderDialog(dialogOpen, setDialogOpen)}
    </>
  );
}
