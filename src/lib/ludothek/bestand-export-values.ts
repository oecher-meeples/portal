import type { AdminBoardGameRow } from "@/lib/ludothek/admin-bestand-rows";
import {
  EXPORT_STATUS_OPTIONS,
  type ExportColumnKey,
} from "@/lib/ludothek/bestand-export-config";
import {
  EMPTY_CELL,
  type ExportCell,
} from "@/lib/ludothek/bestand-export-sort";
import { BOARD_GAME_KIND_LABELS } from "@/lib/ludothek/board-game-kind";
import { BOARD_GAME_TRAIT_FALLBACK_LABELS } from "@/lib/ludothek/board-game-traits";
import { formatValueCents } from "@/lib/ludothek/game-copy-acquisition";
import { GAME_COPY_CHECK_RESULT_LABELS } from "@/lib/ludothek/game-issue";
import {
  LANGUAGE_DEPENDENCE_LABELS,
  RULE_BOOK_LANGUAGE_LABELS,
} from "@/lib/ludothek/language-dependence";
import { copyDetailPath } from "@/lib/short-id/short-id";
import { ZUSTAND_LABELS } from "@/lib/ludothek/zustand-labels";
import { formatDate } from "@/lib/utils/format";
import { siteUrl } from "@/lib/utils/site-url";

/** Was zu einem Exemplar nicht schon in `AdminBoardGameRow` steckt. */
export type CopyExportDetail = {
  createdAt: Date;
  archivedAt: Date | null;
  lastCheckedAt: Date | null;
  lastCheckNote: string | null;
  lastCheckResult: keyof typeof GAME_COPY_CHECK_RESULT_LABELS | null;
  checkCount: number;
  loanedAt: Date | null;
  lastStoredAt: Date | null;
};

/** Zähler des Titels (Ausleihen, Markierungen) — wiederholen sich je Exemplar. */
export type TitleExportStats = {
  loanCount: number;
  lastLoanedAt: Date | null;
  copyCount: number;
  wantToPlayCount: number;
  explainerCount: number;
  /** Private Sammlungseinträge dieses Titels (Mitglieder, nicht Verein). */
  privateCopyCount: number;
};

export const EMPTY_DETAIL: CopyExportDetail = {
  createdAt: new Date(0),
  archivedAt: null,
  lastCheckedAt: null,
  lastCheckNote: null,
  lastCheckResult: null,
  checkCount: 0,
  loanedAt: null,
  lastStoredAt: null,
};

export const EMPTY_STATS: TitleExportStats = {
  loanCount: 0,
  lastLoanedAt: null,
  copyCount: 0,
  wantToPlayCount: 0,
  explainerCount: 0,
  privateCopyCount: 0,
};

export type ExportContext = {
  row: AdminBoardGameRow;
  detail: CopyExportDetail;
  stats: TitleExportStats;
};

const text = (value: string | null | undefined): ExportCell =>
  value ? { raw: value, text: value } : EMPTY_CELL;

const list = (values: readonly string[]): ExportCell => text(values.join(", "));

const yesNo = (value: boolean): ExportCell => text(value ? "ja" : "nein");

function num(
  value: number | null | undefined,
  format: (n: number) => string = String,
): ExportCell {
  return value == null ? EMPTY_CELL : { raw: value, text: format(value) };
}

const decimal = (n: number) =>
  n.toLocaleString("de-DE", { maximumFractionDigits: 2 });

function date(value: Date | string | null | undefined): ExportCell {
  if (!value) return EMPTY_CELL;
  const parsed = new Date(value);
  return { raw: parsed.getTime(), text: formatDate(parsed) };
}

function players(min: number | null, max: number | null): ExportCell {
  if (min == null && max == null) return EMPTY_CELL;
  if (min == null || max == null || min === max)
    return text(String(min ?? max));
  return text(`${min}–${max}`);
}

/** Je Spalte: wie der Wert eines Exemplars aussieht. Eine Spalte, ein Eintrag. */
export const EXPORT_VALUES: Record<
  ExportColumnKey,
  (ctx: ExportContext) => ExportCell
> = {
  inventoryNumber: ({ row }) => num(row.inventoryNumber),
  status: ({ row }) =>
    text(EXPORT_STATUS_OPTIONS.find((o) => o.value === row.status)?.label),
  zustand: ({ row }) => text(ZUSTAND_LABELS[row.zustand]),
  condition: ({ row }) => text(row.condition),
  value: ({ row }) => num(row.valueCents, formatValueCents),
  acquiredOn: ({ row }) => date(row.acquiredOn),
  ruleBookLanguages: ({ row }) =>
    list(row.ruleBookLanguages.map((l) => RULE_BOOK_LANGUAGE_LABELS[l])),
  editionLanguages: ({ row }) => list(row.editionLanguages),
  needsCheck: ({ row }) => yesNo(row.needsCompletenessCheck),
  archivedAt: ({ detail }) => date(detail.archivedAt),
  archivedReason: ({ row }) => text(row.archivedReason),
  createdAt: ({ detail }) => date(detail.createdAt),

  location: ({ row }) => text(row.locationChain),
  responsible: ({ row }) => text(row.responsibleName),
  loanedBy: ({ row, detail }) =>
    detail.loanedAt ? text(row.responsibleName) : EMPTY_CELL,
  loanedAt: ({ detail }) => date(detail.loanedAt),
  unconfirmed: ({ row }) => yesNo(row.isUnconfirmed),
  lastStoredAt: ({ detail }) => date(detail.lastStoredAt),

  lastCheckedAt: ({ detail }) => date(detail.lastCheckedAt),
  lastCheckNote: ({ detail }) => text(detail.lastCheckNote),
  lastCheckResult: ({ detail }) =>
    text(
      detail.lastCheckResult &&
        GAME_COPY_CHECK_RESULT_LABELS[detail.lastCheckResult],
    ),
  checkCount: ({ detail }) => num(detail.checkCount),

  title: ({ row }) => text(row.title),
  secondaryTitle: ({ row }) => text(row.secondaryTitle),
  bggId: ({ row }) => num(row.bggId),
  eans: ({ row }) => list(row.eans),
  kind: ({ row }) => text(BOARD_GAME_KIND_LABELS[row.kind]),
  players: ({ row }) => players(row.minPlayers, row.maxPlayers),
  playTime: ({ row }) => num(row.playTimeMinutes),
  weight: ({ row }) => num(row.weight, decimal),
  averageRating: ({ row }) => num(row.averageRating, decimal),
  yearPublished: ({ row }) => num(row.yearPublished),
  publisher: ({ row }) => list(row.publisher),
  author: ({ row }) => list(row.author),
  illustrator: ({ row }) => list(row.illustrator),
  mechanics: ({ row }) => list(row.mechanics),
  categories: ({ row }) => list(row.categories),
  languageDependence: ({ row }) =>
    text(
      row.languageDependence &&
        LANGUAGE_DEPENDENCE_LABELS[row.languageDependence],
    ),
  traits: ({ row }) =>
    list(row.traits.map((trait) => BOARD_GAME_TRAIT_FALLBACK_LABELS[trait])),
  notes: ({ row }) => text(row.notes),
  privateCopyCount: ({ stats }) => num(stats.privateCopyCount),
  // Mit Inventarnummer direkt das Exemplar (wie der QR-Code), sonst der Titel.
  portalLink: ({ row }) =>
    text(
      siteUrl() +
        (row.inventoryNumber == null
          ? `/ludothek/${row.boardGameSlug}`
          : copyDetailPath(row.boardGameSlug, row.inventoryNumber)),
    ),

  loanCount: ({ stats }) => num(stats.loanCount),
  lastLoanedAt: ({ stats }) => date(stats.lastLoanedAt),
  titleCopyCount: ({ stats }) => num(stats.copyCount),
  wantToPlayCount: ({ stats }) => num(stats.wantToPlayCount),
  explainerCount: ({ stats }) => num(stats.explainerCount),
};
