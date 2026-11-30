/** Sortierung der Ludothek-Übersicht (#711) — reine Logik, kein Prisma. */

export const LUDOTHEK_SORT_KEYS = [
  "title",
  "new",
  "popular",
  "hot",
  "rating",
  "weight",
] as const;
export type LudothekSortKey = (typeof LUDOTHEK_SORT_KEYS)[number];
export type SortDirection = "asc" | "desc";
export type LudothekSort = { key: LudothekSortKey; dir: SortDirection };

/** Fachvokabular: Label + Tooltip je Sortierung. */
export const LUDOTHEK_SORT_OPTIONS: Record<
  LudothekSortKey,
  { label: string; hint: string }
> = {
  title: { label: "A–Z", hint: "Alphabetisch nach Titel" },
  new: { label: "Neu", hint: "Neueste Anschaffungen zuerst" },
  popular: { label: "Beliebt", hint: "Am häufigsten ausgeliehen zuerst" },
  hot: { label: "Hot", hint: "Zuletzt ausgeliehen zuerst" },
  rating: { label: "BGG Wertung", hint: "Beste BGG-Bewertung zuerst" },
  weight: { label: "Komplexität", hint: "Komplexeste Spiele zuerst" },
};

/** Ohne `?sort=` und ohne gemerkte Sortierung (#809). */
export const DEFAULT_LUDOTHEK_SORT: LudothekSort = { key: "new", dir: "desc" };

/** Start-Richtung je Sortierung: A–Z aufsteigend, alle anderen absteigend (#808). */
export function defaultSortDirection(key: LudothekSortKey): SortDirection {
  return key === "title" ? "asc" : "desc";
}

/** Klick-Verhalten: inaktiv → aktiv (Start-Richtung); aktiv → Richtung wechseln. */
export function nextSort(
  current: LudothekSort | undefined,
  key: LudothekSortKey,
): LudothekSort {
  if (current?.key === key) {
    return { key, dir: current.dir === "desc" ? "asc" : "desc" };
  }
  return { key, dir: defaultSortDirection(key) };
}

/** URL-Parameter einer Sortierung — `dir` nur, wenn es von der Start-Richtung abweicht. */
export function sortUrlPatch(sort: LudothekSort): {
  sort: LudothekSortKey;
  dir: SortDirection | undefined;
} {
  return {
    sort: sort.key,
    dir: sort.dir === defaultSortDirection(sort.key) ? undefined : sort.dir,
  };
}

/** Gemerkte Sortierung (#809): `key:dir`, ungültige Werte → `undefined`. */
export function serializeSort(sort: LudothekSort): string {
  return `${sort.key}:${sort.dir}`;
}

export function parseStoredSort(
  raw: string | null | undefined,
): LudothekSort | undefined {
  const [key, dir] = (raw ?? "").split(":");
  if (dir !== "asc" && dir !== "desc") return undefined;
  const parsed = parseLudothekSort(key, dir);
  return parsed?.dir === dir ? parsed : undefined;
}

/** Ungültige Werte → keine Sortierung; fehlende Richtung → Start-Richtung des Schlüssels. */
export function parseLudothekSort(
  key: string | undefined,
  dir: string | undefined,
): LudothekSort | undefined {
  if (!LUDOTHEK_SORT_KEYS.includes(key as LudothekSortKey)) return undefined;
  return {
    key: key as LudothekSortKey,
    dir: (dir === "asc" || dir === "desc"
      ? dir
      : defaultSortDirection(key as LudothekSortKey)) as SortDirection,
  };
}

/** Nur serverseitiger Sortier-Input je Titel — nie im Client-Payload. */
export type LudothekSortData = {
  /** Neuestes Exemplar des Titels (Anschaffungsdatum, dann Inv.-Nr.). */
  newestAcquiredOn: Date | null;
  newestInventoryNumber: number | null;
  loanCount: number;
  lastLoanedAt: Date | null;
};

type SortableGame = {
  boardGameId: string;
  title: string;
  averageRating: number | null;
  weight: number | null;
};

/** Das neueste Exemplar zählt: max. `acquiredOn`, bei Gleichstand max. Inv.-Nr. */
export function pickNewestCopy<
  C extends { acquiredOn: Date | null; inventoryNumber: number | null },
>(copies: C[]): C | undefined {
  return copies.reduce<C | undefined>((best, copy) => {
    if (!best) return copy;
    return compareNewest(copy, best) > 0 ? copy : best;
  }, undefined);
}

function compareNewest(
  a: { acquiredOn: Date | null; inventoryNumber: number | null },
  b: { acquiredOn: Date | null; inventoryNumber: number | null },
): number {
  return (
    compareNullable(a.acquiredOn?.getTime(), b.acquiredOn?.getTime()) ||
    compareNullable(a.inventoryNumber, b.inventoryNumber)
  );
}

/** Aufsteigend; `null`/`undefined` gelten als kleiner als jeder Wert. */
function compareNullable(
  a: number | null | undefined,
  b: number | null | undefined,
): number {
  if (a == null && b == null) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  return a - b;
}

const collator = new Intl.Collator("de", {
  sensitivity: "base",
  numeric: true,
});

function titleKeys(
  game: SortableGame,
  key: LudothekSortKey,
  data: LudothekSortData | undefined,
): (number | null)[] {
  switch (key) {
    case "title":
      return [];
    case "rating":
      return [game.averageRating];
    case "weight":
      return [game.weight];
    case "new":
      return [
        data?.newestAcquiredOn?.getTime() ?? null,
        data?.newestInventoryNumber ?? null,
      ];
    case "popular":
      // 0 Ausleihen = "keine Ausleihe", nicht ein echter Wert → zuletzt.
      return [data && data.loanCount > 0 ? data.loanCount : null];
    case "hot":
      return [data?.lastLoanedAt?.getTime() ?? null];
  }
}

/**
 * Sortiert Exemplar-Zeilen so, dass die Titel in der gewünschten Reihenfolge
 * stehen (Exemplare eines Titels bleiben zusammen und in Eingangsreihenfolge) —
 * `paginateByTitle()` übernimmt die Titelreihenfolge vom ersten Exemplar.
 * Fehlende Werte stehen immer zuletzt, unabhängig von der Richtung;
 * Gleichstand → Titel.
 */
export function sortLudothekGames<G extends SortableGame>(
  games: G[],
  { key, dir }: LudothekSort,
  dataByBoardGameId: Map<string, LudothekSortData>,
): G[] {
  const groups = new Map<string, G[]>();
  for (const game of games) {
    const group = groups.get(game.boardGameId);
    if (group) group.push(game);
    else groups.set(game.boardGameId, [game]);
  }

  const sign = dir === "asc" ? 1 : -1;
  const ordered = [...groups.values()].sort((groupA, groupB) => {
    if (key === "title") {
      return sign * collator.compare(groupA[0].title, groupB[0].title);
    }
    const a = titleKeys(
      groupA[0],
      key,
      dataByBoardGameId.get(groupA[0].boardGameId),
    );
    const b = titleKeys(
      groupB[0],
      key,
      dataByBoardGameId.get(groupB[0].boardGameId),
    );
    for (let i = 0; i < a.length; i++) {
      if (a[i] === null && b[i] === null) continue;
      if (a[i] === null) return 1;
      if (b[i] === null) return -1;
      if (a[i] !== b[i]) return sign * (a[i]! - b[i]!);
    }
    return collator.compare(groupA[0].title, groupB[0].title);
  });

  return ordered.flat();
}
