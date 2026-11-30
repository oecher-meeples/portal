import { rgb } from "pdf-lib";
import type { Color, PDFFont, PDFPage } from "pdf-lib";

/** Standard-Helvetica kann nur WinAnsi (hier: Latin-1) — alles andere wird "?". */
export function sanitize(text: string): string {
  return text.replace(/[^ -~ -ÿ]/g, "?");
}

export function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(candidate, size) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Größte Schrift (<= `max`), mit der `text` in die Box passt, nie unter `min`. */
export function fitFontSize(
  text: string,
  font: PDFFont,
  maxWidth: number,
  maxHeight: number,
  max = 9,
  min = 4.5,
): number {
  const byHeight = Math.min(max, maxHeight * 0.75);
  const byWidth = (maxWidth / font.widthOfTextAtSize(text, 1)) * 0.95;
  return Math.max(min, Math.min(byHeight, byWidth));
}

const HATCH_SPACING = 5;

/** Schraffur wie beim fehlenden Titelbild: 45°-Linien, an der Box beschnitten. */
export function drawHatch(
  page: PDFPage,
  box: { x: number; y: number; width: number; height: number },
  color: Color,
) {
  const { x, y, width, height } = box;
  for (let k = -height; k < width; k += HATCH_SPACING) {
    const startX = Math.max(0, k);
    const endX = Math.min(width, k + height);
    page.drawLine({
      start: { x: x + startX, y: y + (startX - k) },
      end: { x: x + endX, y: y + (endX - k) },
      thickness: 0.4,
      color,
    });
  }
}

/** Farben des Exports: schlicht (Druck) oder bunt mit Vereinsgelb. */
export type PdfTheme = {
  colorful: boolean;
  hatch: Color;
  headerFill: Color | null;
  titleFill: Color | null;
  timeFill: Color | null;
  blockFill: Color;
  blockAccent: Color | null;
};

const YELLOW = rgb(1, 0.871, 0);

export const PLAIN_THEME: PdfTheme = {
  colorful: false,
  hatch: rgb(0.72, 0.72, 0.72),
  headerFill: null,
  titleFill: null,
  timeFill: null,
  blockFill: rgb(1, 1, 1),
  blockAccent: null,
};

export const COLORFUL_THEME: PdfTheme = {
  colorful: true,
  hatch: rgb(0.93, 0.82, 0.3),
  headerFill: YELLOW,
  titleFill: YELLOW,
  timeFill: rgb(1, 0.96, 0.75),
  blockFill: rgb(1, 0.985, 0.88),
  blockAccent: YELLOW,
};
