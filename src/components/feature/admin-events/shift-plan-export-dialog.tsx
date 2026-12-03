"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { PillToggle } from "@/components/ui/pill-toggle";
import { Switch } from "@/components/ui/switch";
import {
  exportShiftPlanCsv,
  exportShiftPlanPdf,
} from "@/components/feature/admin-events/shift-plan-export-actions";
import {
  downloadBase64Pdf,
  downloadShiftPlanCsvFiles,
} from "@/lib/events/shift-plan-export-client";
import { formatDateMedium } from "@/lib/utils/format";

type ExportFormat = "csv" | "pdf" | "pdf-color";

export type ExportDayOption = {
  id: string;
  date: string;
  /** Tage ohne Schichten sind nicht wählbar. */
  hasShifts: boolean;
};

const FORMAT_OPTIONS = [
  { value: "csv", label: "CSV" },
  { value: "pdf", label: "PDF" },
  { value: "pdf-color", label: "PDF in Farbe" },
] as const;

/** Der eine Export-Button des Schichtplans (#917): öffnet einen Dialog mit
 * Format (CSV / PDF / PDF in Farbe), Tagesauswahl und Seiten- bzw.
 * Dateiaufteilung. Merkt sich die letzte Auswahl nicht. */
export function ShiftPlanExportDialog({
  eventId,
  days,
}: {
  eventId: string;
  days: ExportDayOption[];
}) {
  const allDayIds = () =>
    days.filter((day) => day.hasShifts).map((day) => day.id);
  const [format, setFormat] = useState<ExportFormat>("csv");
  const [selected, setSelected] = useState<string[]>(allDayIds);
  const [split, setSplit] = useState(false);

  function reset() {
    setFormat("csv");
    setSelected(allDayIds());
    setSplit(false);
  }

  async function handleExport() {
    if (format === "csv") {
      const result = await exportShiftPlanCsv(eventId, {
        dayIds: selected,
        perDay: split,
      });
      if ("error" in result) return result;
      await downloadShiftPlanCsvFiles(result.files);
      return { success: true as const };
    }
    const result = await exportShiftPlanPdf(eventId, {
      colorful: format === "pdf-color",
      dayIds: selected,
      pagePerDay: split,
    });
    if ("error" in result) return result;
    downloadBase64Pdf(result.filename, result.base64);
    return { success: true as const };
  }

  return (
    <ActionDialog
      trigger={
        <Button variant="outline" size="sm" className="gap-1.5">
          <FileDown className="size-4" />
          Exportieren
        </Button>
      }
      title="Schichtplan exportieren"
      description="Format und Tage wählen."
      submitLabel="Exportieren"
      canSubmit={selected.length > 0}
      onReset={reset}
      action={handleExport}
      refresh={false}
    >
      <div className="flex flex-col gap-4">
        <PillToggle
          ariaLabel="Format"
          options={[...FORMAT_OPTIONS]}
          value={format}
          onChange={(next) => {
            setFormat(next);
            setSplit(false);
          }}
        />
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1 text-sm font-medium">Tage</legend>
          {days.map((day) => (
            <label
              key={day.id}
              className={`flex items-center gap-2 text-sm ${day.hasShifts ? "" : "text-muted-foreground"}`}
            >
              <input
                type="checkbox"
                disabled={!day.hasShifts}
                checked={selected.includes(day.id)}
                onChange={(event) =>
                  setSelected((current) =>
                    event.target.checked
                      ? [...current, day.id]
                      : current.filter((id) => id !== day.id),
                  )
                }
              />
              {formatDateMedium(day.date)}
              {!day.hasShifts && (
                <span className="text-xs">Keine Schichten</span>
              )}
            </label>
          ))}
        </fieldset>
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={split} onCheckedChange={setSplit} />
          {format === "csv" ? "Je Tag eine Datei" : "Eine Seite pro Tag"}
        </label>
      </div>
    </ActionDialog>
  );
}
