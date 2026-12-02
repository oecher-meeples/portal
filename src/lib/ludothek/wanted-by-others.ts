import { prisma } from "@/lib/utils/prisma";
import { getBoardGameIdsWithOpenLfgPosts } from "@/lib/content/lfg";
import {
  WANTED_PAGE_SIZE,
  type WantedParams,
} from "@/lib/ludothek/wanted-by-others-params";
import {
  findSharedCollectionMeeples,
  type SharedCollectionMeeple,
} from "@/lib/ludothek/shared-collection-meeples";

export type WantedByOthersItem = {
  boardGameId: string;
  slug: string;
  title: string;
  imageUrl: string | null;
  /** Meeples (ohne Betrachter, ohne anonymisierte) mit dem Titel auf der Liste. */
  count: number;
  averageRating: number | null;
  loanCount: number;
  copies: number;
  lastLoanedAt: Date | null;
  /** Der Betrachter hat den Titel selbst auf seiner Liste. */
  markedByViewer: boolean;
  hasOpenLfg: boolean;
  meeples: SharedCollectionMeeple[];
};

export type WantedByOthersPage = {
  items: WantedByOthersItem[];
  total: number;
  hasMore: boolean;
};

type SortRow = {
  id: string;
  title: string;
  averageRating: number | null;
  loanCount: number;
  lastLoanedAt: Date | null;
  count: number;
  copies: number;
};

/** Fehlende Werte (nie ausgeliehen, ohne Wertung) stehen immer am Ende. */
function compareNullable(
  a: number | null,
  b: number | null,
  sign: number,
): number {
  if (a === null || b === null) {
    if (a === b) return 0;
    return a === null ? 1 : -1;
  }
  return sign * (a - b);
}

function compareRows(a: SortRow, b: SortRow, { sort, dir }: WantedParams) {
  const sign = dir === "asc" ? 1 : -1;
  const byTitle = a.title.localeCompare(b.title, "de");
  switch (sort) {
    case "title":
      return sign * byTitle;
    case "recent":
      return (
        compareNullable(
          a.lastLoanedAt?.getTime() ?? null,
          b.lastLoanedAt?.getTime() ?? null,
          sign,
        ) || byTitle
      );
    case "rating":
      return compareNullable(a.averageRating, b.averageRating, sign) || byTitle;
    case "loans":
      return sign * (a.loanCount - b.loanCount) || byTitle;
    case "copies":
      return sign * (a.copies - b.copies) || byTitle;
    default:
      return sign * (a.count - b.count) || byTitle;
  }
}

/** Titel auf den Want-to-Play-Listen **anderer** Meeples (#929, #637). Der
 * eigene Eintrag zählt nie mit, anonymisierte Meeples ebenso wenig; Want to
 * Play braucht keine weitere Freigabe (siehe `shared-collection-meeples.ts`).
 *
 * Sortierung und Filter laufen serverseitig über schlanke Kennzahlen je Titel
 * (eine Zeile pro Titel, keine Personen); Personen werden nur für die
 * angezeigte Seite nachgeladen. */
export async function listWantedByOthers(
  viewerId: string,
  params: WantedParams,
): Promise<WantedByOthersPage> {
  const { filters, query, pages } = params;
  const grouped = await prisma.gameWantToPlay.groupBy({
    by: ["boardGameId"],
    where: {
      meepleId: { not: viewerId },
      meeple: { anonymizedAt: null },
      boardGame: {
        ...(query && { title: { contains: query, mode: "insensitive" } }),
        ...(filters.alsoMine && {
          wantToPlayMarks: { some: { meepleId: viewerId } },
        }),
        ...(filters.iOwn && {
          privateCollectionEntries: { some: { meepleId: viewerId } },
        }),
        ...(filters.clubOwns && {
          copies: { some: { status: { not: "DEINVENTARISED" } } },
        }),
      },
    },
    _count: { _all: true },
  });
  if (grouped.length === 0) return { items: [], total: 0, hasMore: false };

  const ids = grouped.map((row) => row.boardGameId);
  const countById = new Map(
    grouped.map((row) => [row.boardGameId, row._count._all]),
  );

  const [games, clubCopies, privateCopies] = await Promise.all([
    prisma.boardGame.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        slug: true,
        title: true,
        imageUrl: true,
        averageRating: true,
        loanCount: true,
        lastLoanedAt: true,
      },
    }),
    prisma.gameCopy.groupBy({
      by: ["boardGameId"],
      where: { boardGameId: { in: ids }, status: { not: "DEINVENTARISED" } },
      _count: { _all: true },
    }),
    // Private Exemplare zählen nur mit freigegebener Sammlung (eigene immer).
    prisma.privateGameCollectionEntry.groupBy({
      by: ["boardGameId"],
      where: {
        boardGameId: { in: ids },
        OR: [
          { meepleId: viewerId },
          { meeple: { privateCollectionVisible: true, anonymizedAt: null } },
        ],
      },
      _count: { _all: true },
    }),
  ]);

  const copiesById = new Map<string, number>();
  for (const row of [...clubCopies, ...privateCopies]) {
    copiesById.set(
      row.boardGameId,
      (copiesById.get(row.boardGameId) ?? 0) + row._count._all,
    );
  }

  const rows: SortRow[] = games.map((game) => ({
    id: game.id,
    title: game.title,
    averageRating: game.averageRating,
    loanCount: game.loanCount,
    lastLoanedAt: game.lastLoanedAt,
    count: countById.get(game.id) ?? 0,
    copies: copiesById.get(game.id) ?? 0,
  }));
  rows.sort((a, b) => compareRows(a, b, params));

  const pageRows = rows.slice(0, pages * WANTED_PAGE_SIZE);
  const pageIds = pageRows.map((row) => row.id);
  const gameById = new Map(games.map((game) => [game.id, game]));

  const [marks, openLfg, meepleLists] = await Promise.all([
    prisma.gameWantToPlay.findMany({
      where: { meepleId: viewerId, boardGameId: { in: pageIds } },
      select: { boardGameId: true },
    }),
    getBoardGameIdsWithOpenLfgPosts(pageIds),
    Promise.all(
      pageIds.map((id) => findSharedCollectionMeeples(id, "wantToPlay")),
    ),
  ]);
  const marked = new Set(marks.map((mark) => mark.boardGameId));

  const items = pageRows.map((row, index): WantedByOthersItem => {
    const game = gameById.get(row.id)!;
    return {
      boardGameId: game.id,
      slug: game.slug,
      title: game.title,
      imageUrl: game.imageUrl,
      count: row.count,
      averageRating: row.averageRating,
      loanCount: row.loanCount,
      copies: row.copies,
      lastLoanedAt: row.lastLoanedAt,
      markedByViewer: marked.has(game.id),
      hasOpenLfg: openLfg.has(game.id),
      // Betrachter erscheint nie in der Personenliste.
      meeples: meepleLists[index].filter(
        (meeple) => meeple.meepleId !== viewerId,
      ),
    };
  });

  return { items, total: rows.length, hasMore: rows.length > pageRows.length };
}
