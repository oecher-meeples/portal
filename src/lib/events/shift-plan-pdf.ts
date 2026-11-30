import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { PDFFont, PDFImage, PDFPage } from "pdf-lib";
import type { ExportDay } from "@/lib/events/shift-plan-export";
import { formatTimePlain, formatWeekdayDate } from "@/lib/utils/format";

const PAGE_WIDTH = 841.89; // A4 quer
const PAGE_HEIGHT = 595.28;
const MARGIN = 28;
const TIME_COLUMN_WIDTH = 66;
const TITLE_HEIGHT = 20;
const HEADER_HEIGHT = 16;
const DAY_GAP = 14;
const LIST_LINE_HEIGHT = 11;
const LIST_FONT_SIZE = 8;
const LIST_LABEL_GAP = 8;
const ICON_SIZE = 8;
/** Höhe einer regulären Schicht (z. B. 2 h): wächst bis hierhin, wenn Platz ist. */
const MAX_UNIT_HEIGHT = 44;
const MIN_UNIT_HEIGHT = 4;
const GREY = rgb(0.85, 0.85, 0.85);
const BORDER = rgb(0.2, 0.2, 0.2);
const LIGHT_BORDER = rgb(0.75, 0.75, 0.75);
const HATCH = rgb(0.72, 0.72, 0.72);
const HATCH_SPACING = 5;

/** Standard-Helvetica kann nur WinAnsi (hier: Latin-1) — alles andere wird "?". */
function sanitize(text: string): string {
  return text.replace(/[^ -~ -ÿ]/g, "?");
}

function wrapText(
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
function fitFontSize(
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

/** Schraffur wie beim fehlenden Titelbild: 45°-Linien, an der Box beschnitten. */
function drawHatch(
  page: PDFPage,
  box: { x: number; y: number; width: number; height: number },
) {
  const { x, y, width, height } = box;
  for (let k = -height; k < width; k += HATCH_SPACING) {
    const startX = Math.max(0, k);
    const endX = Math.min(width, k + height);
    page.drawLine({
      start: { x: x + startX, y: y + (startX - k) },
      end: { x: x + endX, y: y + (endX - k) },
      thickness: 0.4,
      color: HATCH,
    });
  }
}

type ListEntry = { label: string; count: number; lines: string[] };

type Layout = {
  /** Feste Höhe ohne Zeilen: Titel, Kopf, Listen. */
  fixed: number;
  /** Zeilenhöhe relativ zur regulären Schicht (kürzere Schicht = niedriger). */
  weights: number[];
  entries: ListEntry[];
  labelWidth: number;
};

function labelWidth(
  entry: Pick<ListEntry, "label" | "count">,
  font: PDFFont,
  bold: PDFFont,
  hasIcon: boolean,
) {
  const suffix = hasIcon ? `)` : " P.)";
  return (
    bold.widthOfTextAtSize(entry.label, LIST_FONT_SIZE) +
    font.widthOfTextAtSize(
      ` (${entry.count}${hasIcon ? " " : ""}`,
      LIST_FONT_SIZE,
    ) +
    (hasIcon ? ICON_SIZE : 0) +
    font.widthOfTextAtSize(suffix, LIST_FONT_SIZE)
  );
}

function dayLayout(
  day: ExportDay,
  fonts: { font: PDFFont; bold: PDFFont },
  contentWidth: number,
  hasIcon: boolean,
): Layout {
  const labels = day.lists.map((list) => ({
    label: sanitize(list.roleName),
    count: list.count,
  }));
  // Namen stehen rechts neben der Rolle: eine gemeinsame Beschriftungsbreite,
  // Zeilenumbrüche bleiben in der Namensspalte.
  const widest = Math.max(
    0,
    ...labels.map((entry) =>
      labelWidth(entry, fonts.font, fonts.bold, hasIcon),
    ),
  );
  const nameWidth = contentWidth - widest - LIST_LABEL_GAP;
  const entries = day.lists.map((list, index) => ({
    ...labels[index],
    lines: wrapText(
      sanitize(list.names.join(", ")),
      fonts.font,
      LIST_FONT_SIZE,
      nameWidth,
    ),
  }));
  const listHeight = entries.reduce(
    (sum, entry) =>
      sum + Math.max(1, entry.lines.length) * LIST_LINE_HEIGHT + 3,
    0,
  );
  const grid = day.columns.length > 0 ? HEADER_HEIGHT : 0;
  return {
    fixed: TITLE_HEIGHT + grid + (listHeight > 0 ? listHeight + 4 : 0),
    weights:
      day.columns.length > 0
        ? day.timeSlots.map(
            (start, row) =>
              (day.timeSlotEnds[row].getTime() - start.getTime()) /
              60_000 /
              day.regularMinutes,
          )
        : [],
    entries,
    labelWidth: widest,
  };
}

function drawDay(
  page: PDFPage,
  day: ExportDay,
  layout: Layout,
  unit: number,
  top: number,
  fonts: { font: PDFFont; bold: PDFFont },
  icon: PDFImage | null,
) {
  const { font, bold } = fonts;
  const contentWidth = PAGE_WIDTH - 2 * MARGIN;
  page.drawText(sanitize(formatWeekdayDate(day.date)), {
    x: MARGIN,
    y: top - 13,
    size: 12,
    font: bold,
  });
  let y = top - TITLE_HEIGHT;

  if (day.columns.length > 0) {
    const columnWidth = (contentWidth - TIME_COLUMN_WIDTH) / day.columnCount;
    const x0 = MARGIN + TIME_COLUMN_WIDTH;
    const gridTop = y - HEADER_HEIGHT;
    // offsets[r] = Abstand der Oberkante von Zeile r zur Gitter-Oberkante.
    const offsets = [0];
    for (const weight of layout.weights) {
      offsets.push(offsets[offsets.length - 1] + weight * unit);
    }
    const gridHeight = offsets[offsets.length - 1];
    const rowBottom = (row: number) => gridTop - offsets[row + 1];
    const cellBox = (column: number, startRow: number, rowSpan: number) => ({
      x: x0 + column * columnWidth,
      y: gridTop - offsets[startRow + rowSpan],
      width: columnWidth,
      height: offsets[startRow + rowSpan] - offsets[startRow],
    });

    for (const group of day.columns) {
      const x = x0 + group.startColumn * columnWidth;
      const width = group.capacity * columnWidth;
      page.drawRectangle({
        x,
        y: gridTop,
        width,
        height: HEADER_HEIGHT,
        borderColor: BORDER,
        borderWidth: 0.7,
      });
      const label = sanitize(group.roleName);
      const size = fitFontSize(label, bold, width - 4, HEADER_HEIGHT, 9, 5);
      page.drawText(label, {
        x: x + (width - bold.widthOfTextAtSize(label, size)) / 2,
        y: gridTop + (HEADER_HEIGHT - size) / 2 + 1,
        size,
        font: bold,
      });
    }

    day.timeSlots.forEach((slot, row) => {
      const height = offsets[row + 1] - offsets[row];
      const label = `${formatTimePlain(slot)} – ${formatTimePlain(day.timeSlotEnds[row])}`;
      const size = Math.max(3.5, Math.min(7, height - 1.5));
      page.drawText(label, {
        x: MARGIN + 2,
        y: rowBottom(row) + height / 2 - size * 0.35,
        size,
        font,
      });
      page.drawLine({
        start: { x: x0, y: rowBottom(row) },
        end: { x: x0 + day.columnCount * columnWidth, y: rowBottom(row) },
        thickness: 0.3,
        color: LIGHT_BORDER,
      });
    });

    for (const cell of day.emptyCells) {
      drawHatch(page, cellBox(cell.column, cell.startRow, cell.rowSpan));
    }
    for (const cell of day.greyCells) {
      page.drawRectangle({
        ...cellBox(cell.column, cell.startRow, cell.rowSpan),
        color: GREY,
      });
    }
    for (const group of day.columns) {
      const x = x0 + group.startColumn * columnWidth;
      page.drawLine({
        start: { x, y: gridTop },
        end: { x, y: gridTop - gridHeight },
        thickness: 0.7,
        color: BORDER,
      });
      // Mehrere Spalten einer Rolle: schwache, gestrichelte Trennlinien.
      for (let slot = 1; slot < group.capacity; slot++) {
        page.drawLine({
          start: { x: x + slot * columnWidth, y: gridTop },
          end: { x: x + slot * columnWidth, y: gridTop - gridHeight },
          thickness: 0.4,
          color: LIGHT_BORDER,
          dashArray: [2, 2],
        });
      }
    }
    page.drawRectangle({
      x: x0,
      y: gridTop - gridHeight,
      width: day.columnCount * columnWidth,
      height: gridHeight,
      borderColor: BORDER,
      borderWidth: 0.7,
    });

    for (const block of day.blocks) {
      const box = cellBox(block.column, block.startRow, block.rowSpan);
      page.drawRectangle({
        ...box,
        color: rgb(1, 1, 1),
        borderColor: BORDER,
        borderWidth: 0.9,
      });
      const label = sanitize(block.label);
      const size = fitFontSize(label, font, box.width - 4, box.height);
      page.drawText(label, {
        x: box.x + (box.width - font.widthOfTextAtSize(label, size)) / 2,
        y: box.y + (box.height - size) / 2 + size * 0.2,
        size,
        font,
      });
    }
    y = gridTop - gridHeight;
  }

  y -= 4;
  for (const entry of layout.entries) {
    const baseline = y - LIST_LINE_HEIGHT + 2;
    // Rolle (fett, ohne Schichtplanung) mit Personenzahl und Meeple-Symbol.
    let x = MARGIN;
    const draw = (text: string, textFont: PDFFont) => {
      page.drawText(text, {
        x,
        y: baseline,
        size: LIST_FONT_SIZE,
        font: textFont,
      });
      x += textFont.widthOfTextAtSize(text, LIST_FONT_SIZE);
    };
    draw(entry.label, bold);
    if (icon) {
      draw(` (${entry.count} `, font);
      page.drawImage(icon, {
        x,
        y: baseline - 1,
        width: ICON_SIZE,
        height: ICON_SIZE,
      });
      x += ICON_SIZE;
      draw(")", font);
    } else {
      draw(` (${entry.count} P.)`, font);
    }
    // Namen rechts neben der Rolle, Umbrüche bleiben in dieser Spalte.
    entry.lines.forEach((line, index) => {
      page.drawText(line, {
        x: MARGIN + layout.labelWidth + LIST_LABEL_GAP,
        y: baseline - index * LIST_LINE_HEIGHT,
        size: LIST_FONT_SIZE,
        font,
      });
    });
    y -= Math.max(1, entry.lines.length) * LIST_LINE_HEIGHT + 3;
  }
}

/**
 * Rendert den Schichtplan als PDF (#697), A4 quer, immer auf einer Seite: Tage
 * untereinander, die Zeilenhöhe folgt der Schichtlänge (1 h halb so hoch wie
 * 2 h) und wird gemeinsam so skaliert, dass alles passt — bei Platz bis zu
 * `MAX_UNIT_HEIGHT` für eine reguläre Schicht. `meepleIconPng` ist das
 * schwarze Meeple-Symbol für die Personenzahl; ohne fällt es auf „P.“ zurück.
 */
export async function renderShiftPlanPdf(
  days: ExportDay[],
  options: { meepleIconPng?: Uint8Array } = {},
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const icon = options.meepleIconPng
    ? await pdf.embedPng(options.meepleIconPng)
    : null;
  const contentWidth = PAGE_WIDTH - 2 * MARGIN;
  const available = PAGE_HEIGHT - 2 * MARGIN;

  const layouts = days.map((day) =>
    dayLayout(day, { font, bold }, contentWidth, icon !== null),
  );
  const fixed =
    layouts.reduce((sum, layout) => sum + layout.fixed, 0) +
    DAY_GAP * Math.max(0, layouts.length - 1);
  const weightSum = layouts.reduce(
    (sum, layout) => sum + layout.weights.reduce((a, b) => a + b, 0),
    0,
  );
  const unit =
    weightSum === 0
      ? 0
      : Math.min(
          MAX_UNIT_HEIGHT,
          Math.max(MIN_UNIT_HEIGHT, (available - fixed) / weightSum),
        );

  const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let top = PAGE_HEIGHT - MARGIN;
  days.forEach((day, index) => {
    drawDay(page, day, layouts[index], unit, top, { font, bold }, icon);
    const height =
      layouts[index].fixed +
      unit * layouts[index].weights.reduce((a, b) => a + b, 0);
    top -= height + DAY_GAP;
  });

  return pdf.save();
}
