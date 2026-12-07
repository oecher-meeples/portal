"use client";

import JSZip from "jszip";
import { downloadBlob, renderQrLabelPng } from "@/lib/utils/qr-label-image";
import {
  buildExemplarUrl,
  exemplarLabelText,
  qrExportFilename,
  selectQrExportableCopies,
  type QrExportableCopy,
} from "@/lib/inventory/game-copy-qr-export";

/** Browser-seitige PNG-/ZIP-Erzeugung für den QR-Code-Export (#271) — nutzt
 * Canvas/Blob, daher getrennt von der reinen, testbaren Logik in
 * `game-copy-qr-export.ts`. Kein Server-Roundtrip nötig: alle benötigten
 * Daten (Titel, Inventarnummer) liegen der aufrufenden Ansicht bereits vor. */

/** Erzeugt ein PNG (QR-Code + Titel/Inventarnummer als Text) pro Exemplar
 * mit gesetzter Inventarnummer, bündelt sie als ZIP und stößt den Download
 * an. Exemplare ohne Inventarnummer werden stillschweigend übersprungen —
 * Aufrufer können vorher selbst filtern/hinweisen, falls gewünscht. */
export async function exportGameCopyQrCodesZip(
  copies: QrExportableCopy[],
  zipFilename = "exemplar-qr-codes.zip",
): Promise<{ error: string } | { success: true; count: number }> {
  const exportable = selectQrExportableCopies(copies);
  if (exportable.length === 0) {
    return {
      error: "Keines der ausgewählten Exemplare hat eine Inventarnummer.",
    };
  }

  const zip = new JSZip();
  for (const copy of exportable) {
    const blob = await renderQrLabelPng({
      content: buildExemplarUrl(copy.inventoryNumber),
      title: copy.title,
      subtitle: exemplarLabelText(copy.inventoryNumber),
    });
    zip.file(qrExportFilename(copy), blob);
  }
  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlob(zipBlob, zipFilename);

  return { success: true, count: exportable.length };
}
