import type { StorageUnitKind } from "@prisma/client";
import {
  buildShortIdUrl,
  formatShortIdSlug,
  shortIdFromUnitCode,
} from "@/lib/short-id/short-id";

export type LabelUnit = {
  id: string;
  code: string;
  label: string;
  kind: StorageUnitKind;
  /** Für den Baum ab einer Wurzel-Einheit (#1118). */
  parentUnitId?: string | null;
};

/** Größenvariante des Etikettenblatts (#758): Raster und Maße in cm. */
export type LabelLayout = {
  columns: number;
  rows: number;
  /** Zellbreite × -höhe in cm. */
  cellCm: readonly [number, number];
  qrCm: number;
  /** Pixelbreite des erzeugten QR-Bildes. */
  qrPx: number;
  gapCm: number;
};

export const LABEL_LAYOUTS = {
  /** Kleine Etiketten der Seite `/admin/einheiten/etiketten`. */
  standard: {
    columns: 3,
    rows: 4,
    cellCm: [5.4, 3.2],
    qrCm: 1.8,
    qrPx: 200,
    gapCm: 0.3,
  },
  /** A4 groß (#758): 1 cm Rand, 0,5 cm Gap, 3 × 4 Zellen von 6,0 × 6,55 cm. */
  large: {
    columns: 3,
    rows: 4,
    cellCm: [6, 6.55],
    qrCm: 4.8,
    qrPx: 600,
    gapCm: 0.5,
  },
} as const satisfies Record<string, LabelLayout>;

export type LabelLayoutName = keyof typeof LABEL_LAYOUTS;

export function labelsPerPage(layout: LabelLayout) {
  return layout.columns * layout.rows;
}

/** ID zum Abtippen (`box-0012`); `null` für Codes ohne Short-ID. */
export function unitLabelId(unit: Pick<LabelUnit, "code">) {
  const shortId = shortIdFromUnitCode(unit.code);
  return shortId ? formatShortIdSlug(shortId) : null;
}

export type LabelSelection = "all" | "boxes" | "shelves" | "selected";

/** QR-Inhalt eines Einheiten-Etiketts (#546): Short-ID-URL
 * (`OM-BOX-0001` → `…/id/box-0001`); `null` für Codes ohne Short-ID — die
 * bekommen kein QR, statt eines Codes, den kein Scanner mehr versteht. */
export function unitLabelQrContent(unit: Pick<LabelUnit, "code">) {
  const shortId = shortIdFromUnitCode(unit.code);
  return shortId ? buildShortIdUrl(shortId) : null;
}

/** Sorted by code so a printed sheet matches the order units are usually filed in. */
export function selectLabels(
  units: LabelUnit[],
  selection: LabelSelection,
  selectedIds: string[] = [],
) {
  const selectedSet = new Set(selectedIds);
  const filtered = units.filter((unit) => {
    if (selection === "boxes") return unit.kind === "BOX";
    if (selection === "shelves") return unit.kind === "SHELF";
    if (selection === "selected") return selectedSet.has(unit.id);
    return true;
  });

  return [...filtered].sort((a, b) => a.code.localeCompare(b.code));
}

export function paginateLabels(
  units: LabelUnit[],
  perPage: number = labelsPerPage(LABEL_LAYOUTS.standard),
) {
  const pages: LabelUnit[][] = [];
  for (let i = 0; i < units.length; i += perPage) {
    pages.push(units.slice(i, i + perPage));
  }
  return pages;
}
