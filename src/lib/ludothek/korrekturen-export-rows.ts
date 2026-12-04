import type { Prisma } from "@prisma/client";
import {
  buildAdminBoardGameRows,
  type AdminBoardGameRow,
} from "@/lib/ludothek/admin-bestand-rows";
import {
  EMPTY_DETAIL,
  EMPTY_STATS,
  EXPORT_VALUES,
} from "@/lib/ludothek/bestand-export-values";
import {
  standortMatcher,
  zustandMatcher,
  type OpenLocation,
} from "@/lib/ludothek/export-copy-filters";
import {
  EMPTY_CELL,
  sortCellRows,
  type ExportCell,
  type ExportSortEntry,
} from "@/lib/ludothek/export-table";
import {
  ALL_CRITERIA,
  KORREKTUREN_COLUMN_BY_KEY,
  type KorrekturenColumnKey,
  type KorrekturenExportConfig,
  type KorrekturenFilters,
} from "@/lib/ludothek/korrekturen-export-config";
import { hasGap, type MissingKey } from "@/lib/ludothek/missing-data";
import {
  EDITION_OPTION_SELECT,
  toEditionOption,
} from "@/lib/ludothek/taxonomy/edition-options";
import { prisma } from "@/lib/utils/prisma";

export type KorrekturenExportTable = {
  columns: KorrekturenColumnKey[];
  rows: ExportCell[][];
  /** Verschiedene Titel unter den exportierten Exemplaren. */
  titleCount: number;
  /** Je Lücke: wie viele Exemplare sie unter den Filtern haben — auch für
   * nicht gewählte Lücken. */
  counts: Record<MissingKey, number>;
};

type CopyExtra = OpenLocation & {
  edition: string | null;
  lastCheckedAt: Date | null;
};

/** Vereinsexemplar = nicht archiviert, wie auf der Seite „Korrekturen“. */
function copyWhere({
  status,
  art,
}: KorrekturenFilters): Prisma.GameCopyWhereInput {
  const conditions: Prisma.GameCopyWhereInput[] = [{ archivedAt: null }];
  if (status.length > 0) conditions.push({ status: { in: status } });
  if (art !== "alle") {
    const kind = art === "spiel" ? "BOARDGAME" : "BOARDGAME_EXPANSION";
    conditions.push({ boardGame: { kind } });
  }
  return { AND: conditions };
}

/** Eine Query für alle Exemplare statt einer pro Zeile. */
async function loadCopyExtras(copyIds: string[]) {
  const copies = await prisma.gameCopy.findMany({
    where: { id: { in: copyIds } },
    select: {
      id: true,
      lastCheckedAt: true,
      version: { select: EDITION_OPTION_SELECT },
      holdings: {
        where: { endedAt: null },
        select: { unitId: true, vereinsmitgliedId: true },
      },
    },
  });
  return new Map<string, CopyExtra>(
    copies.map((copy) => [
      copy.id,
      {
        edition: copy.version ? toEditionOption(copy.version).label : null,
        lastCheckedAt: copy.lastCheckedAt,
        openUnitId: copy.holdings[0]?.unitId ?? null,
        openMemberId: copy.holdings[0]?.vereinsmitgliedId ?? null,
      },
    ]),
  );
}

function toCell(
  key: KorrekturenColumnKey,
  row: AdminBoardGameRow,
  extra: CopyExtra | undefined,
): ExportCell {
  if (key === "edition") {
    return extra?.edition
      ? { raw: extra.edition, text: extra.edition }
      : EMPTY_CELL;
  }
  return EXPORT_VALUES[key]({
    row,
    detail: { ...EMPTY_DETAIL, lastCheckedAt: extra?.lastCheckedAt ?? null },
    stats: EMPTY_STATS,
  });
}

/** Rangfolge: Kopfzeilen-Klicks, Auswahlfeld, dann immer Spielname und
 * zuletzt Inventarnummer. */
function effectiveSort({ sort, sortBy }: KorrekturenExportConfig) {
  const result: ExportSortEntry<KorrekturenColumnKey>[] = [...sort];
  for (const key of [sortBy, "title", "inventoryNumber"] as const) {
    if (!result.some((entry) => entry.key === key)) {
      result.push({ key, dir: "asc" });
    }
  }
  return result;
}

/** Alle Vereinsexemplare, die die einschränkenden Filter erfüllen. */
async function loadCandidates(filters: KorrekturenFilters) {
  const allRows = await buildAdminBoardGameRows({
    showDeinventarised: true,
    extraWhere: copyWhere(filters),
    nameWithNickname: true,
  });
  const matchesZustand = zustandMatcher(filters.zustand);
  const rows = allRows.filter((row) => matchesZustand(row.zustand));
  const [extras, matchesStandort] = await Promise.all([
    loadCopyExtras(rows.map((row) => row.id)),
    standortMatcher(filters.standort),
  ]);
  return {
    extras,
    candidates: rows.filter((row) => {
      const extra = extras.get(row.id);
      return !matchesStandort || (!!extra && matchesStandort(extra));
    }),
  };
}

/**
 * Die Tabelle, die der Korrekturen-Export (#1025) zeigt und schreibt:
 * Vereinsexemplare, denen mindestens eine gewählte Angabe fehlt. Vorschau und
 * CSV nutzen genau diese Funktion.
 */
export async function loadKorrekturenExportTable(
  config: KorrekturenExportConfig,
): Promise<KorrekturenExportTable> {
  const { candidates, extras } = await loadCandidates(config.filters);

  const counts = Object.fromEntries(
    ALL_CRITERIA.map((key) => [
      key,
      candidates.filter((row) => hasGap(key, row)).length,
    ]),
  ) as Record<MissingKey, number>;
  const matched = candidates.filter((row) =>
    config.criteria.some((key) => hasGap(key, row)),
  );

  // Die Sortierschlüssel hängen als unsichtbare Spalten hinten an, damit auch
  // nach nicht exportierten Werten sortiert werden kann.
  const sort = effectiveSort(config);
  const keys = [...config.columns, ...sort.map((entry) => entry.key)];
  const sorted = sortCellRows(
    matched.map((row) =>
      keys.map((key) => toCell(key, row, extras.get(row.id))),
    ),
    keys,
    sort,
    (key) => KORREKTUREN_COLUMN_BY_KEY.get(key)?.type,
  );

  return {
    columns: config.columns,
    rows: sorted.map((row) => row.slice(0, config.columns.length)),
    titleCount: new Set(matched.map((row) => row.boardGameId)).size,
    counts,
  };
}
