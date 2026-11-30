import type { PDFFont } from "pdf-lib";
import type { ExportDay } from "@/lib/events/shift-plan-export";
import {
  sanitize,
  wrapTextVariable,
} from "@/lib/events/shift-plan-pdf-helpers";

export const TITLE_HEIGHT = 20;
export const HEADER_HEIGHT = 16;
export const LIST_LINE_HEIGHT = 11;
export const LIST_FONT_SIZE = 8;
export const LIST_LABEL_GAP = 8;
export const ICON_SIZE = 8;
/** Abstand zwischen Logo und umbrochenem Text bzw. Tabelle. */
const LOGO_GAP = 6;

export type ListEntry = { label: string; count: number; lines: string[] };

export type Layout = {
  /** Feste Höhe ohne Zeilen: Titel, Kopf, Listen. */
  fixed: number;
  /** Höhe der Titelzeile (beim ersten Tag mit Logo ggf. höher). */
  titleHeight: number;
  /** Zeilenhöhe relativ zur regulären Schicht (kürzere Schicht = niedriger). */
  weights: number[];
  entries: ListEntry[];
  labelWidth: number;
};

/** Das Logo in der oberen rechten Ecke der Seite (Platz ist reserviert). */
export type LogoBox = { width: number; height: number };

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

/**
 * Layout eines Tages. `logo` ist nur für den ersten Tag gesetzt: Eine Tabelle
 * beginnt unterhalb des Logos (höhere Titelzeile), Listen-Text, der in die
 * Logo-Ecke ragen würde, bricht früher um.
 */
export function dayLayout(
  day: ExportDay,
  fonts: { font: PDFFont; bold: PDFFont },
  contentWidth: number,
  hasIcon: boolean,
  logo: LogoBox | null,
): Layout {
  const hasGrid = day.columns.length > 0;
  const logoBottom = logo ? logo.height + LOGO_GAP : 0;
  const titleHeight = hasGrid
    ? Math.max(TITLE_HEIGHT, logoBottom)
    : TITLE_HEIGHT;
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
  // Ohne Tabelle beginnen die Listen direkt unter dem Titel — dort liegt das Logo.
  let offset = titleHeight + (hasGrid ? HEADER_HEIGHT : 0) + 4;
  const entries = day.lists.map((list, index) => {
    const entryTop = offset;
    const lines = wrapTextVariable(
      sanitize(list.names.join(", ")),
      fonts.font,
      LIST_FONT_SIZE,
      (lineIndex) =>
        logo && entryTop + lineIndex * LIST_LINE_HEIGHT < logoBottom
          ? nameWidth - logo.width - LOGO_GAP
          : nameWidth,
    );
    offset += Math.max(1, lines.length) * LIST_LINE_HEIGHT + 3;
    return { ...labels[index], lines };
  });
  const listHeight = entries.reduce(
    (sum, entry) =>
      sum + Math.max(1, entry.lines.length) * LIST_LINE_HEIGHT + 3,
    0,
  );
  return {
    fixed:
      titleHeight +
      (hasGrid ? HEADER_HEIGHT : 0) +
      (listHeight > 0 ? listHeight + 4 : 0),
    titleHeight,
    weights: hasGrid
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
