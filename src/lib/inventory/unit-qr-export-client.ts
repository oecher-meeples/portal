"use client";

import JSZip from "jszip";
import QRCode from "qrcode";
import { downloadBlob, renderQrLabelPng } from "@/lib/utils/qr-label-image";
import type { LabelUnit } from "@/lib/inventory/labels";
import {
  unitQrFilename,
  unitQrLabel,
  type UnitQrVariant,
} from "@/lib/inventory/unit-qr";
import {
  buildUnitLabelPdf,
  type PdfLabel,
} from "@/lib/inventory/unit-label-pdf";

/** Browser-seitiger QR-Download für Einheiten (#1101): ein PNG, eine ZIP
 * mit einem PNG pro Einheit oder ein PDF-Etikettenbogen. */

type QrUnit = Pick<LabelUnit, "id" | "code" | "label">;

export type UnitQrSection = { heading?: string; units: QrUnit[] };

const origin = () => window.location.origin;

export async function downloadUnitQrPng(
  unit: QrUnit,
  variant: UnitQrVariant,
): Promise<{ success: true } | { error: string }> {
  const label = unitQrLabel(unit, variant, origin());
  if (!label) return { error: `${unit.code} hat keinen Short-Link.` };
  downloadBlob(await renderQrLabelPng(label), unitQrFilename(unit, variant));
  return { success: true };
}

export async function downloadUnitQrZip(
  units: QrUnit[],
  filename: string,
): Promise<{ success: true; count: number }> {
  const zip = new JSZip();
  let count = 0;
  for (const unit of units) {
    const label = unitQrLabel(unit, "short-link", origin());
    if (!label) continue;
    zip.file(unitQrFilename(unit, "short-link"), await renderQrLabelPng(label));
    count += 1;
  }
  downloadBlob(await zip.generateAsync({ type: "blob" }), filename);
  return { success: true, count };
}

async function toPdfLabel(unit: QrUnit): Promise<PdfLabel | null> {
  const label = unitQrLabel(unit, "short-link", origin());
  if (!label) return null;
  const dataUrl = await QRCode.toDataURL(label.content, {
    margin: 1,
    width: 300,
  });
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  return {
    qrPng: Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)),
    title: label.title,
    subtitle: label.subtitle,
  };
}

export async function downloadUnitQrPdf(
  sections: UnitQrSection[],
  filename: string,
): Promise<{ success: true }> {
  const pdfSections = await Promise.all(
    sections.map(async (section) => ({
      heading: section.heading,
      labels: (await Promise.all(section.units.map(toPdfLabel))).filter(
        (label): label is PdfLabel => label !== null,
      ),
    })),
  );
  const bytes = await buildUnitLabelPdf(pdfSections);
  downloadBlob(
    new Blob([bytes as BlobPart], { type: "application/pdf" }),
    filename,
  );
  return { success: true };
}
