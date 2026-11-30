import { rgb } from "pdf-lib";
import type { Color, PDFFont, PDFPage } from "pdf-lib";

/** Standard-Helvetica kann nur WinAnsi (hier: Latin-1) — alles andere wird "?". */
export function sanitize(text: string): string {
  return text.replace(/[^ -~ -ÿ]/g, "?");
}

/** Zeilenumbruch mit zeilenabhängiger Breite (z. B. neben dem Logo, #835). */
export function wrapTextVariable(
  text: string,
  font: PDFFont,
  size: number,
  widthOfLine: (lineIndex: number) => number,
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const candidate = line ? `${line} ${word}` : word;
    if (
      line &&
      font.widthOfTextAtSize(candidate, size) > widthOfLine(lines.length)
    ) {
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

/** Rechteck mit runden Ecken (pdf-lib kennt keinen Radius): als SVG-Pfad. */
export function drawRoundedRect(
  page: PDFPage,
  box: { x: number; y: number; width: number; height: number },
  style: {
    radius: number;
    color: Color;
    borderColor: Color;
    borderWidth: number;
  },
) {
  const { width: w, height: h } = box;
  const r = Math.min(style.radius, w / 2, h / 2);
  // drawSvgPath: y läuft nach unten, Ursprung oben links an (x, y + h).
  const path = [
    `M ${r} 0`,
    `H ${w - r}`,
    `A ${r} ${r} 0 0 1 ${w} ${r}`,
    `V ${h - r}`,
    `A ${r} ${r} 0 0 1 ${w - r} ${h}`,
    `H ${r}`,
    `A ${r} ${r} 0 0 1 0 ${h - r}`,
    `V ${r}`,
    `A ${r} ${r} 0 0 1 ${r} 0`,
    "Z",
  ].join(" ");
  page.drawSvgPath(path, {
    x: box.x,
    y: box.y + h,
    color: style.color,
    borderColor: style.borderColor,
    borderWidth: style.borderWidth,
  });
}

/** Außenabstände zur Blattkante in pt. */
export type PageEdges = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

/** Äußerster druckbarer Rand (Drucker-Mindestrand) — Balken liegen darin. */
const PRINT_EDGE = 14;

/**
 * Die vier Balken des Vorstands-Briefbogens (#831): links ein dicker gelber
 * Balken über die volle Höhe und ein schmaler, kürzerer daneben, oben zwei
 * schwarze Linien (lang/kurz). Sie bilden den äußersten Rand — der Inhalt
 * bleibt innerhalb von `LETTERHEAD_EDGES`.
 */
export function drawLetterheadBars(
  page: PDFPage,
  pageWidth: number,
  pageHeight: number,
) {
  const yellow = rgb(1, 0.871, 0);
  const black = rgb(0, 0, 0);
  const top = pageHeight - PRINT_EDGE;
  const height = pageHeight - 2 * PRINT_EDGE;
  page.drawRectangle({
    x: PRINT_EDGE,
    y: top - height * 0.55,
    width: 1.8,
    height: height * 0.55,
    color: yellow,
  });
  page.drawRectangle({
    x: PRINT_EDGE + 5,
    y: PRINT_EDGE,
    width: 4.5,
    height,
    color: yellow,
  });
  page.drawLine({
    start: { x: PRINT_EDGE, y: top },
    end: { x: pageWidth - PRINT_EDGE, y: top },
    thickness: 2.2,
    color: black,
  });
  page.drawLine({
    start: { x: PRINT_EDGE + 8, y: top - 6 },
    end: { x: PRINT_EDGE + 8 + (pageWidth - 2 * PRINT_EDGE) * 0.5, y: top - 6 },
    thickness: 2.2,
    color: black,
  });
}

/** Farben des Exports: schlicht (Druck) oder bunt mit Vereinsgelb. */
export type PdfTheme = {
  colorful: boolean;
  /** Außenabstände des Inhalts — im bunten Export innerhalb der Balken. */
  edges: PageEdges;
  letterheadBars: boolean;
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
  edges: { left: 28, right: 28, top: 28, bottom: 28 },
  letterheadBars: false,
  hatch: rgb(0.72, 0.72, 0.72),
  headerFill: null,
  titleFill: null,
  timeFill: null,
  blockFill: rgb(1, 1, 1),
  blockAccent: null,
};

export const COLORFUL_THEME: PdfTheme = {
  colorful: true,
  // Balken: links bis ~24 pt, oben bis ~27 pt; dazu 8 pt Luft.
  edges: { left: 34, right: 24, top: 36, bottom: 24 },
  letterheadBars: true,
  hatch: rgb(0.93, 0.82, 0.3),
  headerFill: YELLOW,
  titleFill: YELLOW,
  timeFill: rgb(1, 0.96, 0.75),
  blockFill: rgb(1, 0.985, 0.88),
  blockAccent: YELLOW,
};
