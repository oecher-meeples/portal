"use client";

import QRCode from "qrcode";

/**
 * QR-Etikett als PNG (Browser, Canvas): QR-Code oben, darunter eine fette
 * Titelzeile und eine Monospace-Zeile. Geteilt vom Exemplar-Export (#271)
 * und vom Einheiten-QR-Download (#1101).
 */

const QR_SIZE = 320;
const LABEL_WIDTH = 400;
const TEXT_AREA_HEIGHT = 90;

export type QrLabel = {
  /** Inhalt des QR-Codes. */
  content: string;
  title: string;
  subtitle: string;
};

export async function renderQrLabelPng(label: QrLabel): Promise<Blob> {
  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, label.content, { margin: 1, width: QR_SIZE });

  const canvas = document.createElement("canvas");
  canvas.width = LABEL_WIDTH;
  canvas.height = QR_SIZE + TEXT_AREA_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas wird nicht unterstützt.");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(qrCanvas, (canvas.width - QR_SIZE) / 2, 0);

  ctx.fillStyle = "#000000";
  ctx.textAlign = "center";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText(label.title, canvas.width / 2, QR_SIZE + 32, canvas.width - 20);
  ctx.font = "16px monospace";
  ctx.fillText(label.subtitle, canvas.width / 2, QR_SIZE + 60);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("PNG-Erzeugung fehlgeschlagen."));
    }, "image/png");
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
