import { buildAdminBoardGameRows } from "@/lib/ludothek/admin-bestand-rows";
import { bestandExportWhere } from "@/lib/ludothek/admin-bestand-filters";
import {
  EXPORT_TITLE_COUNTER_KEYS,
  type BestandExportConfig,
  type ExportColumnKey,
} from "@/lib/ludothek/bestand-export-config";
import {
  sortExportRows,
  type ExportCell,
} from "@/lib/ludothek/bestand-export-sort";
import {
  EMPTY_DETAIL,
  EMPTY_STATS,
  EXPORT_VALUES,
  type CopyExportDetail,
  type TitleExportStats,
} from "@/lib/ludothek/bestand-export-values";
import { isLoanHolding } from "@/lib/ludothek/holding-settlement";
import {
  standortMatcher,
  zustandMatcher,
  type OpenLocation,
} from "@/lib/ludothek/export-copy-filters";
import { prisma } from "@/lib/utils/prisma";

export type BestandExportTable = {
  columns: ExportColumnKey[];
  rows: ExportCell[][];
};

type CopyLookup = OpenLocation & { detail: CopyExportDetail };

/** Eine Query für alle exportierten Exemplare statt einer pro Zeile. */
async function loadCopyDetails(copyIds: string[]) {
  const copies = await prisma.gameCopy.findMany({
    where: { id: { in: copyIds } },
    select: {
      id: true,
      createdAt: true,
      archivedAt: true,
      lastCheckedAt: true,
      _count: { select: { checks: true } },
      checks: {
        orderBy: { checkedAt: "desc" },
        take: 1,
        select: { note: true, result: true },
      },
      holdings: {
        where: { OR: [{ endedAt: null }, { unitId: { not: null } }] },
        orderBy: { startedAt: "desc" },
        select: {
          endedAt: true,
          unitId: true,
          vereinsmitgliedId: true,
          origin: true,
          startedAt: true,
        },
      },
    },
  });
  return new Map<string, CopyLookup>(
    copies.map((copy) => {
      const open = copy.holdings.find((h) => h.endedAt === null);
      const lastStored = copy.holdings.find((h) => h.unitId !== null);
      return [
        copy.id,
        {
          detail: {
            createdAt: copy.createdAt,
            archivedAt: copy.archivedAt,
            lastCheckedAt: copy.lastCheckedAt,
            lastCheckNote: copy.checks[0]?.note ?? null,
            lastCheckResult: copy.checks[0]?.result ?? null,
            checkCount: copy._count.checks,
            loanedAt: open && isLoanHolding(open) ? open.startedAt : null,
            lastStoredAt: lastStored?.startedAt ?? null,
          },
          openUnitId: open?.unitId ?? null,
          openMemberId: open?.vereinsmitgliedId ?? null,
        },
      ];
    }),
  );
}

async function loadTitleStats(titleIds: string[]) {
  const titles = await prisma.boardGame.findMany({
    where: { id: { in: titleIds } },
    select: {
      id: true,
      loanCount: true,
      lastLoanedAt: true,
      _count: {
        select: {
          copies: { where: { archivedAt: null } },
          wantToPlayMarks: true,
          explainerGames: true,
          privateCollectionEntries: true,
        },
      },
    },
  });
  return new Map<string, TitleExportStats>(
    titles.map((title) => [
      title.id,
      {
        loanCount: title.loanCount,
        lastLoanedAt: title.lastLoanedAt,
        copyCount: title._count.copies,
        wantToPlayCount: title._count.wantToPlayMarks,
        explainerCount: title._count.explainerGames,
        privateCopyCount: title._count.privateCollectionEntries,
      },
    ]),
  );
}

/**
 * Die Tabelle, die der Bestands-Export (#905) zeigt und schreibt: gefiltert,
 * auf die gewählten Spalten reduziert und sortiert. Vorschau und CSV nutzen
 * genau diese Funktion, damit beide nie auseinanderlaufen.
 */
export async function loadBestandExportTable(
  config: BestandExportConfig,
  now: Date = new Date(),
): Promise<BestandExportTable> {
  const allRows = await buildAdminBoardGameRows({
    showDeinventarised: true,
    extraWhere: bestandExportWhere(config.filters, now),
    nameWithNickname: true,
  });
  const matchesZustand = zustandMatcher(config.filters.zustand);
  const rows = allRows.filter((row) => matchesZustand(row.zustand));

  const needsStats = config.columns.some((key) =>
    EXPORT_TITLE_COUNTER_KEYS.includes(key),
  );
  const titleIds = [...new Set(rows.map((row) => row.boardGameId))];
  const [details, matchesStandort, stats] = await Promise.all([
    loadCopyDetails(rows.map((row) => row.id)),
    standortMatcher(config.filters.standort),
    needsStats && titleIds.length > 0
      ? loadTitleStats(titleIds)
      : new Map<string, TitleExportStats>(),
  ]);

  const cells = rows
    .filter((row) => {
      const lookup = details.get(row.id);
      return !matchesStandort || (!!lookup && matchesStandort(lookup));
    })
    .map((row) => {
      const context = {
        row,
        detail: details.get(row.id)?.detail ?? EMPTY_DETAIL,
        stats: stats.get(row.boardGameId) ?? EMPTY_STATS,
      };
      return config.columns.map((key) => EXPORT_VALUES[key](context));
    });

  return {
    columns: config.columns,
    rows: sortExportRows(cells, config.columns, config.sort),
  };
}
