import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { PDFFont, PDFImage, PDFPage } from "pdf-lib";
import {
  COLORFUL_THEME,
  PLAIN_THEME,
  drawHatch,
  drawLetterheadBars,
  drawRoundedRect,
  fitFontSize,
  sanitize,
  wrapText,
  type PdfTheme,
} from "@/lib/events/shift-plan-pdf-helpers";
import type { ExportDay } from "@/lib/events/shift-plan-export";
import { formatTimePlain, formatWeekdayDate } from "@/lib/utils/format";

const PAGE_WIDTH = 841.89; // A4 quer
const PAGE_HEIGHT = 595.28;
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

/** Alles, was beim Zeichnen eines Tages gebraucht wird. */
type RenderContext = {
  fonts: { font: PDFFont; bold: PDFFont };
  icon: PDFImage | null;
  theme: PdfTheme;
  /** Runde Profilbilder je Meeple-ID (nur im bunten Export). */
  pictures: Map<string, PDFImage>;
};

/** Linker Rand und Inhaltsbreite des gewählten Themes. */
function contentBox(theme: PdfTheme) {
  const { left, right } = theme.edges;
  return { left, width: PAGE_WIDTH - left - right };
}

function drawDay(
  page: PDFPage,
  day: ExportDay,
  layout: Layout,
  unit: number,
  top: number,
  { fonts, icon, theme, pictures }: RenderContext,
) {
  const { font, bold } = fonts;
  const { left, width: contentWidth } = contentBox(theme);
  const title = sanitize(formatWeekdayDate(day.date));
  if (theme.titleFill) {
    drawRoundedRect(
      page,
      {
        x: left,
        y: top - 17,
        width: bold.widthOfTextAtSize(title, 12) + 14,
        height: 18,
      },
      {
        radius: 6,
        color: theme.titleFill,
        borderColor: BORDER,
        borderWidth: 0.9,
      },
    );
  }
  page.drawText(title, {
    x: left + (theme.titleFill ? 7 : 0),
    y: top - 13,
    size: 12,
    font: bold,
  });
  let y = top - TITLE_HEIGHT;

  if (day.columns.length > 0) {
    const columnWidth = (contentWidth - TIME_COLUMN_WIDTH) / day.columnCount;
    const x0 = left + TIME_COLUMN_WIDTH;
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
        ...(theme.headerFill ? { color: theme.headerFill } : {}),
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
      if (theme.timeFill && row % 2 === 0) {
        page.drawRectangle({
          x: left,
          y: rowBottom(row),
          width: TIME_COLUMN_WIDTH,
          height,
          color: theme.timeFill,
        });
      }
      page.drawText(label, {
        x: left + 2,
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
      drawHatch(
        page,
        cellBox(cell.column, cell.startRow, cell.rowSpan),
        theme.hatch,
      );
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
        color: theme.blockFill,
        borderColor: BORDER,
        borderWidth: 0.9,
      });
      if (theme.blockAccent) {
        page.drawRectangle({
          x: box.x,
          y: box.y,
          width: 3,
          height: box.height,
          color: theme.blockAccent,
        });
      }
      // Profilbild links (nur Meeples mit Bild), Name im restlichen Platz.
      const picture = pictures.get(block.helperId);
      const photo = picture ? Math.min(box.height - 6, box.width * 0.4, 30) : 0;
      const hasPhoto = picture !== undefined && photo >= 10;
      if (hasPhoto && picture) {
        page.drawImage(picture, {
          x: box.x + 6,
          y: box.y + (box.height - photo) / 2,
          width: photo,
          height: photo,
        });
      }
      const textX = box.x + (hasPhoto ? photo + 9 : 0);
      const textWidth = box.width - (hasPhoto ? photo + 9 : 0);
      const label = sanitize(block.label);
      const size = fitFontSize(label, font, textWidth - 4, box.height);
      page.drawText(label, {
        x: textX + (textWidth - font.widthOfTextAtSize(label, size)) / 2,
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
    let x = left;
    const draw = (text: string, textFont: PDFFont) => {
      page.drawText(text, {
        x,
        y: baseline,
        size: LIST_FONT_SIZE,
        font: textFont,
      });
      x += textFont.widthOfTextAtSize(text, LIST_FONT_SIZE);
    };
    if (theme.headerFill) {
      page.drawRectangle({
        x: left - 2,
        y: baseline - 2,
        width: layout.labelWidth + 4,
        height: LIST_FONT_SIZE + 3,
        color: theme.headerFill,
      });
    }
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
        x: left + layout.labelWidth + LIST_LABEL_GAP,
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
  options: {
    meepleIconPng?: Uint8Array;
    /** Bunter Export (#825): Akzentfarben, Briefbogen-Balken, Profilbilder. */
    colorful?: {
      /** Runde Profilbilder als PNG je Meeple-ID. */
      pictures?: Map<string, Uint8Array>;
    };
  } = {},
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const icon = options.meepleIconPng
    ? await pdf.embedPng(options.meepleIconPng)
    : null;
  const theme = options.colorful ? COLORFUL_THEME : PLAIN_THEME;
  const { left, width: contentWidth } = contentBox(theme);
  const available = PAGE_HEIGHT - theme.edges.top - theme.edges.bottom;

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
  const pictures = new Map<string, PDFImage>();
  for (const [helperId, png] of options.colorful?.pictures ?? []) {
    pictures.set(helperId, await pdf.embedPng(png));
  }
  const context: RenderContext = {
    fonts: { font, bold },
    icon,
    theme,
    pictures,
  };
  if (theme.letterheadBars) drawLetterheadBars(page, PAGE_WIDTH, PAGE_HEIGHT);
  let top = PAGE_HEIGHT - theme.edges.top;
  days.forEach((day, index) => {
    drawDay(page, day, layouts[index], unit, top, context);
    const height =
      layouts[index].fixed +
      unit * layouts[index].weights.reduce((a, b) => a + b, 0);
    top -= height + DAY_GAP;
  });

  return pdf.save();
}
