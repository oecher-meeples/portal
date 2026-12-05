import type { DbClient } from "@/lib/utils/prisma";
import { UserFacingError } from "@/lib/utils/action-result";
import { keepAsAlternateNames } from "@/lib/ludothek/keep-alternate-names";
import { staleConflict } from "@/lib/ludothek/title-conflicts";
import {
  leftoverTitleNames,
  MERGE_FIELD_LABELS,
  mergeTitleCounters,
  pickSurvivor,
  planFieldMerge,
  resolveMergedFields,
  type MergeField,
  type MergeFieldChoices,
  type MergeFieldConflict,
  type MergeTitleRecord,
} from "@/lib/ludothek/board-game-merge-plan";
import {
  countTitleReferences,
  moveTitleReferences,
} from "@/lib/ludothek/board-game-merge-relations";

/**
 * Kern von „Titel zusammenführen“ (#891) ohne Rechteprüfung — nur über die
 * Server Actions in `board-game-merge.ts` aufrufen. Eigenes Modul, weil eine
 * `"use server"`-Datei jede exportierte Funktion als Action veröffentlicht.
 */

/** Ein Titel, wie die Vorschau ihn zeigt. */
export type MergeParty = {
  id: string;
  slug: string;
  title: string;
  secondaryTitle: string | null;
  imageUrl: string | null;
  copyCount: number;
  inventoryNumbers: number[];
};

export type BoardGameMergePreview = {
  survivor: MergeParty;
  dropped: MergeParty;
  /** Leere Felder des verbleibenden Titels, die der andere füllt. */
  autoFilled: MergeField[];
  conflicts: MergeFieldConflict[];
  moves: Awaited<ReturnType<typeof countTitleReferences>>["moves"];
  droppedPrivateInventoryNumbers: number[];
  /** Stand beider Titel — `mergeBoardGames` bricht ab, wenn er sich ändert. */
  version: string;
};

const TITLE_SELECT = {
  id: true,
  slug: true,
  title: true,
  secondaryTitle: true,
  bggId: true,
  kind: true,
  minPlayers: true,
  maxPlayers: true,
  playTimeMinutes: true,
  weight: true,
  averageRating: true,
  imageUrl: true,
  description: true,
  explainerVideoUrl: true,
  languageDependence: true,
  yearPublished: true,
  notes: true,
  traits: true,
  explainerWanted: true,
  loanCount: true,
  lastLoanedAt: true,
  loansByWeekday: true,
  updatedAt: true,
  copies: {
    select: { inventoryNumber: true },
    orderBy: { inventoryNumber: "asc" },
  },
} as const;

type LoadedTitle = MergeTitleRecord & {
  slug: string;
  updatedAt: Date;
  copies: { inventoryNumber: number | null }[];
};

function inventoryNumbers(title: LoadedTitle) {
  return title.copies.flatMap((copy) =>
    copy.inventoryNumber === null ? [] : [copy.inventoryNumber],
  );
}

function toParty(title: LoadedTitle): MergeParty {
  return {
    id: title.id,
    slug: title.slug,
    title: title.title,
    secondaryTitle: title.secondaryTitle,
    imageUrl: title.imageUrl,
    copyCount: title.copies.length,
    inventoryNumbers: inventoryNumbers(title),
  };
}

function versionOf(a: LoadedTitle, b: LoadedTitle) {
  return [a, b]
    .sort((x, y) => x.id.localeCompare(y.id))
    .map((title) => `${title.id}@${title.updatedAt.toISOString()}`)
    .join("|");
}

/** Lädt beide Titel und bestimmt, welcher bleibt. */
async function loadPair(db: DbClient, openedId: string, otherId: string) {
  if (openedId === otherId) {
    throw new UserFacingError(
      "Ein Titel kann nicht mit sich selbst zusammengeführt werden.",
    );
  }
  // Nacheinander: läuft auch in der Transaktion (eine Verbindung).
  const load = (id: string) =>
    db.boardGame.findUnique({
      where: { id },
      select: TITLE_SELECT,
    }) as Promise<LoadedTitle | null>;
  const opened = await load(openedId);
  const other = await load(otherId);
  if (!opened || !other) throw staleConflict();

  const { survivorId } = pickSurvivor(
    { id: opened.id, inventoriedCopyCount: inventoryNumbers(opened).length },
    { id: other.id, inventoriedCopyCount: inventoryNumbers(other).length },
  );
  const [survivor, dropped] =
    survivorId === opened.id ? [opened, other] : [other, opened];
  return { survivor, dropped, version: versionOf(opened, other) };
}

/** Was beim Zusammenführen passiert, ohne etwas zu ändern. */
export async function buildBoardGameMergePreview(
  db: DbClient,
  openedId: string,
  otherId: string,
): Promise<BoardGameMergePreview> {
  const { survivor, dropped, version } = await loadPair(db, openedId, otherId);
  const references = await countTitleReferences(db, {
    survivorId: survivor.id,
    droppedId: dropped.id,
  });
  return {
    survivor: toParty(survivor),
    dropped: toParty(dropped),
    ...planFieldMerge(survivor, dropped),
    ...references,
    version,
  };
}

/** Führt beide Titel zusammen — innerhalb einer Transaktion aufrufen. */
export async function mergeBoardGamesTx(
  tx: DbClient,
  openedId: string,
  otherId: string,
  choices: MergeFieldChoices,
  expectedVersion: string,
) {
  const { survivor, dropped, version } = await loadPair(tx, openedId, otherId);
  if (version !== expectedVersion) throw staleConflict();

  const resolved = resolveMergedFields(survivor, dropped, choices);
  if ("missing" in resolved) {
    throw new UserFacingError(
      `Bitte noch entscheiden: ${resolved.missing
        .map((field) => MERGE_FIELD_LABELS[field])
        .join(", ")}.`,
    );
  }
  const ids = { survivorId: survivor.id, droppedId: dropped.id };
  await moveTitleReferences(tx, ids);

  // Die BGG-ID ist eindeutig: erst beim gelöschten Titel freigeben.
  await tx.boardGame.update({
    where: { id: dropped.id },
    data: { bggId: null },
  });
  await tx.boardGame.update({
    where: { id: survivor.id },
    data: {
      ...resolved.values,
      ...mergeTitleCounters(survivor, dropped),
    },
  });
  await keepAsAlternateNames(
    tx,
    survivor.id,
    leftoverTitleNames(survivor, dropped, resolved.values),
    [resolved.values.title, resolved.values.secondaryTitle],
  );
  await tx.boardGame.delete({ where: { id: dropped.id } });
  return {
    survivorSlug: survivor.slug,
    droppedSlug: dropped.slug,
    /** Beide bisherigen Cover — nach der Transaktion ggf. aufzuräumen. */
    previousCovers: [survivor.imageUrl, dropped.imageUrl],
  };
}
