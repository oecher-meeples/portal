"use client";

import JSZip from "jszip";
import { downloadBlob } from "@/lib/utils/download-blob";
import { downloadCsv } from "@/lib/utils/csv";
import type { ShiftPlanCsvFile } from "@/lib/events/shift-plan-csv";

/** Lädt die CSV-Dateien des Schichtplan-Exports (#917) herunter: eine Datei
 * direkt, mehrere gebündelt als ZIP (`jszip`, Vorbild
 * `game-copy-qr-export-client.ts`). */
export async function downloadShiftPlanCsvFiles(
  files: ShiftPlanCsvFile[],
): Promise<void> {
  if (files.length === 1) {
    downloadCsv(files[0].filename, files[0].csv);
    return;
  }
  const zip = new JSZip();
  for (const file of files) zip.file(file.filename, `FEFF${file.csv}`);
  downloadBlob("schichtplan.zip", await zip.generateAsync({ type: "blob" }));
}

/** Base64-PDF (Ergebnis der Server Action) herunterladen. */
export function downloadBase64Pdf(filename: string, base64: string): void {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  downloadBlob(filename, new Blob([bytes], { type: "application/pdf" }));
}
