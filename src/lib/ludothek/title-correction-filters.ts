/* Ohne Prisma: Filterlogik der Seite „Korrekturen“ (#1010), läuft im Client. */
import { isMissing } from "@/lib/ludothek/missing-data";
import type { CorrectionRow } from "@/lib/ludothek/title-corrections";

export type CorrectionSource = "club" | "private" | "none";

export const CORRECTION_SOURCE_LABELS: Record<CorrectionSource, string> = {
  club: "Vereinsbestand",
  private: "Private Exemplare",
  none: "Ohne Exemplare",
};

const SOURCE_TESTS: Record<CorrectionSource, (row: CorrectionRow) => boolean> =
  {
    club: (row) => row.copies.length > 0,
    private: (row) => row.privateCopies.length > 0,
    none: (row) => row.copies.length === 0 && row.privateCopies.length === 0,
  };

export type CorrectionMode =
  | "all"
  | "incomplete"
  | "noBggId"
  | "noEan"
  | "noImage"
  | "copyWithoutVersion"
  | "copyWithoutLanguage";

export const CORRECTION_MODE_LABELS: Record<CorrectionMode, string> = {
  all: "Alle zeigen",
  incomplete: "Nur unvollständige Daten",
  noBggId: "Ohne BGG-ID",
  noEan: "Ohne EAN",
  noImage: "Ohne Bild",
  copyWithoutVersion: "Exemplar ohne Version",
  copyWithoutLanguage: "Exemplar ohne Sprache",
};

const noBggId = (row: CorrectionRow) => isMissing.bggId(row);
const noEan = (row: CorrectionRow) => isMissing.ean(row);
/* Das Bild zählt nur auf der Seite, nicht im CSV-Export (#1025). */
const noImage = (row: CorrectionRow) => !row.imageUrl;
const copyWithoutVersion = (row: CorrectionRow) =>
  row.copies.some(isMissing.version);
const copyWithoutLanguage = (row: CorrectionRow) =>
  row.copies.some(isMissing.language);
const copyWithoutNumber = (row: CorrectionRow) =>
  row.copies.some(isMissing.inventoryNumber);

/** Private Exemplare sind nur lesbar und machen einen Titel nie unvollständig. */
export function isIncomplete(row: CorrectionRow) {
  return [
    noBggId,
    noEan,
    noImage,
    copyWithoutVersion,
    copyWithoutLanguage,
    copyWithoutNumber,
  ].some((test) => test(row));
}

const MODE_TESTS: Record<CorrectionMode, (row: CorrectionRow) => boolean> = {
  all: () => true,
  incomplete: isIncomplete,
  noBggId,
  noEan,
  noImage,
  copyWithoutVersion,
  copyWithoutLanguage,
};

export type CorrectionFilter = {
  search: string;
  sources: readonly CorrectionSource[];
  mode: CorrectionMode;
};

export const DEFAULT_CORRECTION_FILTER: CorrectionFilter = {
  search: "",
  sources: ["club"],
  mode: "incomplete",
};

/** Titel, die mindestens zu einem Bestandsfilter, zum Vollständigkeitsfilter
 * und zur Suche (Titel, Sekundär-, Alternativtitel) passen. */
export function filterCorrectionRows(
  rows: readonly CorrectionRow[],
  { search, sources, mode }: CorrectionFilter,
) {
  const term = search.trim().toLowerCase();
  return rows.filter(
    (row) =>
      sources.some((source) => SOURCE_TESTS[source](row)) &&
      MODE_TESTS[mode](row) &&
      (!term ||
        [row.title, row.secondaryTitle, ...row.alternateNames].some((name) =>
          name?.toLowerCase().includes(term),
        )),
  );
}
