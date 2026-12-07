import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";

/**
 * Etikettenbogen als PDF (#1101, Abschnitte #1118): A4, drei QR-Codes pro
 * Zeile, Label und Code darunter. Jeder Abschnitt beginnt in einer neuen
 * Zeile, eine Überschrift steht über einer Trennlinie. Abschnitte dürfen
 * über zwei Seiten laufen.
 */

export type PdfLabel = { qrPng: Uint8Array; title: string; subtitle: string };
export type PdfLabelSection = { heading?: string; labels: PdfLabel[] };

const PAGE = { width: 595.28, height: 841.89 };
const MARGIN = 36;
const COLUMNS = 3;
const QR_SIZE = 110;
const CELL_HEIGHT = QR_SIZE + 34;
const HEADING_HEIGHT = 24;
const CELL_WIDTH = (PAGE.width - 2 * MARGIN) / COLUMNS;

export type GridItem =
  | { kind: "heading"; page: number; y: number; text: string }
  | { kind: "label"; page: number; x: number; y: number; index: number };

/** Positionen (PDF-Koordinaten, `y` = Oberkante) für alle Abschnitte —
 * rein, damit Zeilenumbruch und Seitenwechsel testbar sind. */
export function layoutLabelGrid(
  sections: { heading?: string; count: number }[],
): GridItem[] {
  const items: GridItem[] = [];
  let page = 0;
  let y = PAGE.height - MARGIN;
  let index = 0;
  const ensure = (height: number) => {
    if (y - height >= MARGIN) return;
    page += 1;
    y = PAGE.height - MARGIN;
  };

  for (const section of sections) {
    if (section.heading) {
      ensure(HEADING_HEIGHT + CELL_HEIGHT);
      items.push({ kind: "heading", page, y, text: section.heading });
      y -= HEADING_HEIGHT;
    }
    for (let i = 0; i < section.count; i += COLUMNS) {
      ensure(CELL_HEIGHT);
      const inRow = Math.min(COLUMNS, section.count - i);
      for (let column = 0; column < inRow; column++) {
        items.push({
          kind: "label",
          page,
          x: MARGIN + column * CELL_WIDTH,
          y,
          index: index++,
        });
      }
      y -= CELL_HEIGHT;
    }
  }
  return items;
}

/** Nur Zeichen, die die Standardschrift kodieren kann (WinAnsi). */
function printable(font: PDFFont, text: string) {
  return [...text]
    .map((char) => {
      try {
        font.encodeText(char);
        return char;
      } catch {
        return "?";
      }
    })
    .join("");
}

function centered(font: PDFFont, text: string, size: number, x: number) {
  const width = font.widthOfTextAtSize(text, size);
  return x + Math.max(0, (CELL_WIDTH - width) / 2);
}

export async function buildUnitLabelPdf(
  sections: PdfLabelSection[],
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const mono = await pdf.embedFont(StandardFonts.Courier);
  const labels = sections.flatMap((section) => section.labels);
  const grid = layoutLabelGrid(
    sections.map((s) => ({ heading: s.heading, count: s.labels.length })),
  );

  const pages = [pdf.addPage([PAGE.width, PAGE.height])];
  const pageAt = (n: number) => {
    while (pages.length <= n)
      pages.push(pdf.addPage([PAGE.width, PAGE.height]));
    return pages[n];
  };

  for (const item of grid) {
    const page = pageAt(item.page);
    if (item.kind === "heading") {
      page.drawText(printable(bold, item.text), {
        x: MARGIN,
        y: item.y - 12,
        size: 11,
        font: bold,
      });
      page.drawLine({
        start: { x: MARGIN, y: item.y - 18 },
        end: { x: PAGE.width - MARGIN, y: item.y - 18 },
        thickness: 0.75,
        color: rgb(0, 0, 0),
      });
      continue;
    }
    const label = labels[item.index];
    const image = await pdf.embedPng(label.qrPng);
    page.drawImage(image, {
      x: item.x + (CELL_WIDTH - QR_SIZE) / 2,
      y: item.y - QR_SIZE,
      width: QR_SIZE,
      height: QR_SIZE,
    });
    const title = printable(bold, label.title);
    page.drawText(title, {
      x: centered(bold, title, 9, item.x),
      y: item.y - QR_SIZE - 12,
      size: 9,
      font: bold,
      maxWidth: CELL_WIDTH - 8,
    });
    const subtitle = printable(mono, label.subtitle);
    page.drawText(subtitle, {
      x: centered(mono, subtitle, 8, item.x),
      y: item.y - QR_SIZE - 24,
      size: 8,
      font: mono,
    });
  }
  return pdf.save();
}
