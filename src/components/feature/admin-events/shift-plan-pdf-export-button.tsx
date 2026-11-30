"use client";

import { ChevronDown, FileDown, Palette } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAction } from "@/components/ui/use-action";
import { exportShiftPlanPdf } from "@/components/feature/admin-events/shift-plan-export-actions";
import { downloadBlob } from "@/lib/utils/download-blob";

/** "Als PDF exportieren" für den ganzen Schichtplan des Events (#697), dahinter
 * ein Menü mit „PDF in Bunt exportieren“ (#825). */
export function ShiftPlanPdfExportButton({ eventId }: { eventId: string }) {
  const colorful = useAction();

  async function handleExport(options?: { colorful: boolean }) {
    const result = await exportShiftPlanPdf(eventId, options);
    if ("error" in result) return result;

    const bytes = Uint8Array.from(atob(result.base64), (c) => c.charCodeAt(0));
    downloadBlob(
      result.filename,
      new Blob([bytes], { type: "application/pdf" }),
    );
    return { success: true as const };
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex">
        <ActionButton
          variant="outline"
          size="sm"
          className="rounded-r-none"
          action={() => handleExport()}
          refresh={false}
        >
          <FileDown className="size-4" />
          Als PDF exportieren
        </ActionButton>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="outline"
                size="sm"
                className="-ml-px rounded-l-none"
                aria-label="Weitere PDF-Optionen"
                disabled={colorful.pending}
              >
                <ChevronDown className="size-4" />
              </Button>
            }
          />
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() =>
                colorful.run(() => handleExport({ colorful: true }))
              }
            >
              <Palette className="size-4" />
              PDF in Bunt exportieren
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {colorful.pending && (
        <p className="text-muted-foreground text-xs">Erstelle PDF …</p>
      )}
      {colorful.error && (
        <p className="text-destructive text-xs">{colorful.error}</p>
      )}
    </div>
  );
}
