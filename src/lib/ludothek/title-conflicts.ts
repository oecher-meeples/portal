import { normaliseEan } from "@/lib/inventory/ean";
import { parseBggId } from "@/lib/ludothek/bgg-id";
import { assertEansAvailable } from "@/lib/ludothek/board-game-eans";
import {
  isValidTitleConflictValue,
  TITLE_CONFLICT_FIELD_LABELS,
  type TitleConflictField,
} from "@/lib/ludothek/title-conflict-fields";
import { UserFacingError } from "@/lib/utils/action-result";
import { prisma, type DbClient } from "@/lib/utils/prisma";

export type TitleConflictParty = {
  title: string;
  imageUrl: string | null;
  copyCount: number;
  inventoryNumbers: number[];
};

export type TitleConflict = {
  field: TitleConflictField;
  value: string;
  current: TitleConflictParty;
  owner: TitleConflictParty & { id: string };
};

/** Der bisherige Besitzer verliert `value`: Ersatzwert oder `null` = entfernen. */
export type OwnerChange = {
  ownerId: string;
  field: TitleConflictField;
  value: string;
  replacement: string | null;
};

const PARTY_SELECT = {
  id: true,
  title: true,
  imageUrl: true,
  copies: {
    select: { inventoryNumber: true },
    orderBy: { inventoryNumber: "asc" },
  },
} as const;

type PartyRecord = {
  title: string;
  imageUrl: string | null;
  copies: { inventoryNumber: number | null }[];
};

function toParty(record: PartyRecord): TitleConflictParty {
  return {
    title: record.title,
    imageUrl: record.imageUrl,
    copyCount: record.copies.length,
    inventoryNumbers: record.copies.flatMap((copy) =>
      copy.inventoryNumber === null ? [] : [copy.inventoryNumber],
    ),
  };
}

function isDecided(
  changes: readonly OwnerChange[],
  field: TitleConflictField,
  value: string,
) {
  return changes.some(
    (change) => change.field === field && change.value === value,
  );
}

async function findOwnerId(field: TitleConflictField, value: string) {
  if (field === "bggId") {
    const owner = await prisma.boardGame.findUnique({
      where: { bggId: Number(value) },
      select: { id: true },
    });
    return owner?.id ?? null;
  }
  const row = await prisma.boardGameEan.findUnique({
    where: { ean: value },
    select: { boardGameId: true },
  });
  return row?.boardGameId ?? null;
}

/** Alle noch nicht entschiedenen Werte, die bereits einem anderen Titel gehören. */
export async function findTitleConflicts(
  boardGameId: string,
  wanted: { bggId?: number | null; eans: readonly string[] },
  decided: readonly OwnerChange[] = [],
): Promise<TitleConflict[]> {
  const candidates: { field: TitleConflictField; value: string }[] = [
    ...(wanted.bggId
      ? [{ field: "bggId" as const, value: String(wanted.bggId) }]
      : []),
    ...wanted.eans.map((value) => ({ field: "ean" as const, value })),
  ];

  const conflicts: TitleConflict[] = [];
  for (const { field, value } of candidates) {
    if (isDecided(decided, field, value)) continue;
    const ownerId = await findOwnerId(field, value);
    if (!ownerId || ownerId === boardGameId) continue;

    const [current, owner] = await Promise.all(
      [boardGameId, ownerId].map((id) =>
        prisma.boardGame.findUnique({ where: { id }, select: PARTY_SELECT }),
      ),
    );
    if (!current || !owner) continue;
    conflicts.push({
      field,
      value,
      current: toParty(current),
      owner: { id: ownerId, ...toParty(owner) },
    });
  }
  return conflicts;
}

export function staleConflict() {
  return new UserFacingError(
    "Der Eintrag wurde inzwischen geändert. Bitte den Dialog neu öffnen.",
  );
}

function parseReplacement({ field, value, replacement }: OwnerChange) {
  if (replacement === null) return null;
  const label = TITLE_CONFLICT_FIELD_LABELS[field];
  if (!isValidTitleConflictValue(field, replacement)) {
    throw new UserFacingError(`Die neue ${label} ist ungültig.`);
  }
  const normalised =
    field === "bggId"
      ? String(parseBggId(replacement))
      : normaliseEan(replacement);
  if (normalised === value) {
    throw new UserFacingError(
      `Die neue ${label} muss sich vom strittigen Wert unterscheiden.`,
    );
  }
  return normalised;
}

async function changeOwnerBggId(
  tx: DbClient,
  change: OwnerChange,
  replacement: string | null,
) {
  const bggId = replacement === null ? null : Number(replacement);
  if (bggId !== null) {
    const taken = await tx.boardGame.findUnique({
      where: { bggId },
      select: { title: true },
    });
    if (taken) {
      throw new UserFacingError(
        `Die BGG-ID ${bggId} gehört bereits zum Titel „${taken.title}“.`,
      );
    }
  }
  const { count } = await tx.boardGame.updateMany({
    where: { id: change.ownerId, bggId: Number(change.value) },
    data: { bggId },
  });
  if (count === 0) throw staleConflict();
}

async function changeOwnerEan(
  tx: DbClient,
  change: OwnerChange,
  replacement: string | null,
) {
  if (replacement !== null) await assertEansAvailable([replacement], "", tx);
  const { count } = await tx.boardGameEan.deleteMany({
    where: { boardGameId: change.ownerId, ean: change.value },
  });
  if (count === 0) throw staleConflict();
  if (replacement !== null) {
    await tx.boardGameEan.create({
      data: { boardGameId: change.ownerId, ean: replacement },
    });
  }
}

/** Nimmt den Verlierern ihren Wert weg — vor dem Update des Gewinners, in
 * derselben Transaktion. Trifft nur den tatsächlichen Besitzer. */
export async function applyOwnerChanges(
  tx: DbClient,
  changes: readonly OwnerChange[],
) {
  for (const change of changes) {
    const replacement = parseReplacement(change);
    if (change.field === "bggId") {
      await changeOwnerBggId(tx, change, replacement);
    } else {
      await changeOwnerEan(tx, change, replacement);
    }
  }
}
