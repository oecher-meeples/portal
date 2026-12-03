import { buildAdminBoardGameRows } from "@/lib/ludothek/admin-bestand-rows";
import { bestandExportWhere } from "@/lib/ludothek/admin-bestand-filters";
import {
  EXPORT_TITLE_COUNTER_KEYS,
  type BestandExportConfig,
  type ExportColumnKey,
  type ExportZustand,
} from "@/lib/ludothek/bestand-export-config";
import {
  sortExportRows,
  type ExportCell,
} from "@/lib/ludothek/bestand-export-sort";
import {
  EXPORT_VALUES,
  type CopyExportDetail,
  type TitleExportStats,
} from "@/lib/ludothek/bestand-export-values";
import { isLoanHolding } from "@/lib/ludothek/holding-settlement";
import { findUnitAncestor, walkUnitChain } from "@/lib/ludothek/unit-chain";
import { prisma } from "@/lib/utils/prisma";

export type BestandExportTable = {
  columns: ExportColumnKey[];
  rows: ExportCell[][];
};

const EMPTY_DETAIL: CopyExportDetail = {
  createdAt: new Date(0),
  archivedAt: null,
  lastCheckedAt: null,
  lastCheckNote: null,
  lastCheckResult: null,
  checkCount: 0,
  loanedAt: null,
  lastStoredAt: null,
};

const EMPTY_STATS: TitleExportStats = {
  loanCount: 0,
  lastLoanedAt: null,
  copyCount: 0,
  wantToPlayCount: 0,
  explainerCount: 0,
  privateCopyCount: 0,
};

type CopyLookup = {
  detail: CopyExportDetail;
  openUnitId: string | null;
  openMemberId: string | null;
};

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

function zustandMatcher(selected: ExportZustand[]) {
  if (selected.length === 0) return () => true;
  return (zustand: string) =>
    selected.some((option) =>
      option === "ausgeliehen"
        ? zustand.startsWith("ausgeliehen")
        : zustand === option,
    );
}

/**
 * „Bei Person X“ (Halter des Exemplars oder Verwahrer des Regals, in dem es
 * liegt) oder „in Einheit Y“ (auch in darin liegenden Einheiten). `null`,
 * wenn kein Standortfilter gesetzt ist.
 */
async function standortMatcher({
  memberIds,
  unitIds,
}: BestandExportConfig["filters"]["standort"]) {
  if (memberIds.length === 0 && unitIds.length === 0) return null;

  const [units, keeperMeeples] = await Promise.all([
    prisma.storageUnit.findMany({
      select: {
        id: true,
        label: true,
        parentUnitId: true,
        keeperMeepleId: true,
      },
    }),
    memberIds.length > 0
      ? prisma.meeple.findMany({
          where: { member: { id: { in: memberIds } } },
          select: { id: true },
        })
      : [],
  ]);
  const unitById = new Map(units.map((unit) => [unit.id, unit]));
  const parentById = new Map(units.map((unit) => [unit.id, unit.parentUnitId]));
  const keeperIds = new Set(keeperMeeples.map((meeple) => meeple.id));

  return ({ openUnitId, openMemberId }: CopyLookup) => {
    if (openMemberId && memberIds.includes(openMemberId)) return true;
    if (!openUnitId) return false;
    if (
      findUnitAncestor(openUnitId, parentById, (id) => unitIds.includes(id))
    ) {
      return true;
    }
    const { keeperMeepleId } = walkUnitChain(openUnitId, unitById);
    return keeperMeepleId !== null && keeperIds.has(keeperMeepleId);
  };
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
