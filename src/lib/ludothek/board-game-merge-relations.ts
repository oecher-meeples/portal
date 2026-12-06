import type { DbClient } from "@/lib/utils/prisma";
import { higherExplainerLevel } from "@/lib/ludothek/board-game-merge-plan";

/**
 * Hängt beim Zusammenführen (#891) alle Verweise vom gelöschten auf den
 * verbleibenden Titel um. Wo eine Unique-Regel greift, wird die Doppelung
 * vorher nach der Konfliktregel aufgelöst. `GameHolding`, `GameCopyCheck` und
 * `GameHoldingDispute` hängen am Exemplar und bleiben unberührt.
 */

type Ids = { survivorId: string; droppedId: string };

/** Versionen zuerst: Exemplare und Sammlungseinträge zeigen auf sie, und
 * `onDelete: SetNull` würde ihre Version sonst beim Löschen leeren. */
async function moveVersions(tx: DbClient, { survivorId, droppedId }: Ids) {
  // Nacheinander, nicht parallel: in einer Transaktion teilen sich alle
  // Abfragen eine Verbindung (pg warnt sonst, ab pg 9 ein Fehler).
  const dropped = await tx.boardGameVersion.findMany({
    where: { boardGameId: droppedId, bggVersionId: { not: null } },
    select: { id: true, bggVersionId: true },
  });
  const survivor = await tx.boardGameVersion.findMany({
    where: { boardGameId: survivorId, bggVersionId: { not: null } },
    select: { id: true, bggVersionId: true },
  });
  const survivorByBggId = new Map(
    survivor.map((version) => [version.bggVersionId, version.id]),
  );
  for (const version of dropped) {
    const target = survivorByBggId.get(version.bggVersionId);
    if (!target) continue;
    const move = {
      where: { versionId: version.id },
      data: { versionId: target },
    };
    await tx.gameCopy.updateMany(move);
    await tx.privateGameCollectionEntry.updateMany(move);
    await tx.boardGameVersion.delete({ where: { id: version.id } });
  }
  await tx.boardGameVersion.updateMany({
    where: { boardGameId: droppedId },
    data: { boardGameId: survivorId },
  });
}

/** Ein Sammlungseintrag je Meeple: der des verbleibenden Titels. Leihen des
 * anderen wandern vorher mit. Liefert die entfallenen privaten Inventarnummern. */
async function moveCollectionEntries(
  tx: DbClient,
  { survivorId, droppedId }: Ids,
) {
  const dropped = await tx.privateGameCollectionEntry.findMany({
    where: { boardGameId: droppedId },
    select: { id: true, meepleId: true, privateInventoryNumber: true },
  });
  const survivor = await tx.privateGameCollectionEntry.findMany({
    where: {
      boardGameId: survivorId,
      meepleId: { in: dropped.map((entry) => entry.meepleId) },
    },
    select: { id: true, meepleId: true },
  });
  const survivorByMeeple = new Map(
    survivor.map((entry) => [entry.meepleId, entry.id]),
  );
  const duplicates = dropped.filter((entry) =>
    survivorByMeeple.has(entry.meepleId),
  );
  for (const entry of duplicates) {
    await tx.eventLoan.updateMany({
      where: { privateEntryId: entry.id },
      data: { privateEntryId: survivorByMeeple.get(entry.meepleId) },
    });
  }
  if (duplicates.length > 0) {
    await tx.privateGameCollectionEntry.deleteMany({
      where: { id: { in: duplicates.map((entry) => entry.id) } },
    });
  }
  await tx.privateGameCollectionEntry.updateMany({
    where: { boardGameId: droppedId },
    data: { boardGameId: survivorId },
  });
  return duplicates.map((entry) => entry.privateInventoryNumber);
}

/** Eine private Event-Leihe je Event und Eigentümer:in: die ausgegebene hat
 * Vorrang, sonst die des verbleibenden Titels. */
async function movePrivateEventLoans(
  tx: DbClient,
  { survivorId, droppedId }: Ids,
) {
  const select = {
    id: true,
    eventId: true,
    ownerMeepleId: true,
    status: true,
  } as const;
  const dropped = await tx.privateEventLoan.findMany({
    where: { boardGameId: droppedId },
    select,
  });
  const survivor = await tx.privateEventLoan.findMany({
    where: {
      boardGameId: survivorId,
      ownerMeepleId: { in: dropped.map((loan) => loan.ownerMeepleId) },
    },
    select,
  });
  const key = (loan: { eventId: string; ownerMeepleId: string }) =>
    `${loan.eventId}|${loan.ownerMeepleId}`;
  const survivorByKey = new Map(survivor.map((loan) => [key(loan), loan]));

  const toDelete: string[] = [];
  for (const loan of dropped) {
    const other = survivorByKey.get(key(loan));
    if (!other) continue;
    const droppedWins = loan.status === "LOANED" && other.status !== "LOANED";
    toDelete.push(droppedWins ? other.id : loan.id);
  }
  if (toDelete.length > 0) {
    await tx.privateEventLoan.deleteMany({ where: { id: { in: toDelete } } });
  }
  await tx.privateEventLoan.updateMany({
    where: { boardGameId: droppedId },
    data: { boardGameId: survivorId },
  });
}

/** Ein Erklärer-Eintrag je Meeple, mit dem höheren Niveau. */
async function moveExplainerGames(
  tx: DbClient,
  { survivorId, droppedId }: Ids,
) {
  const dropped = await tx.explainerGame.findMany({
    where: { boardGameId: droppedId },
    select: { id: true, meepleId: true, level: true },
  });
  const survivor = await tx.explainerGame.findMany({
    where: {
      boardGameId: survivorId,
      meepleId: { in: dropped.map((entry) => entry.meepleId) },
    },
    select: { id: true, meepleId: true, level: true },
  });
  const survivorByMeeple = new Map(
    survivor.map((entry) => [entry.meepleId, entry]),
  );
  const duplicates: string[] = [];
  for (const entry of dropped) {
    const other = survivorByMeeple.get(entry.meepleId);
    if (!other) continue;
    duplicates.push(entry.id);
    const level = higherExplainerLevel(other.level, entry.level);
    if (level !== other.level) {
      await tx.explainerGame.update({
        where: { id: other.id },
        data: { level },
      });
    }
  }
  if (duplicates.length > 0) {
    await tx.explainerGame.deleteMany({ where: { id: { in: duplicates } } });
  }
  await tx.explainerGame.updateMany({
    where: { boardGameId: droppedId },
    data: { boardGameId: survivorId },
  });
}

/** Eine „Will ich spielen“-Markierung je Meeple. */
async function moveWantToPlay(tx: DbClient, { survivorId, droppedId }: Ids) {
  const survivor = await tx.gameWantToPlay.findMany({
    where: { boardGameId: survivorId },
    select: { meepleId: true },
  });
  await tx.gameWantToPlay.deleteMany({
    where: {
      boardGameId: droppedId,
      meepleId: { in: survivor.map((mark) => mark.meepleId) },
    },
  });
  await tx.gameWantToPlay.updateMany({
    where: { boardGameId: droppedId },
    data: { boardGameId: survivorId },
  });
}

/** Mitwirkende und Tags: doppelte Verknüpfungen verwerfen. */
async function moveContributorsAndTags(
  tx: DbClient,
  { survivorId, droppedId }: Ids,
) {
  const contributors = await tx.boardGameContributor.findMany({
    where: { boardGameId: survivorId },
    select: { contributorId: true, role: true },
  });
  if (contributors.length > 0) {
    await tx.boardGameContributor.deleteMany({
      where: { boardGameId: droppedId, OR: contributors },
    });
  }
  await tx.boardGameContributor.updateMany({
    where: { boardGameId: droppedId },
    data: { boardGameId: survivorId },
  });

  const tags = await tx.boardGameTag.findMany({
    where: { boardGameId: survivorId },
    select: { tagId: true },
  });
  await tx.boardGameTag.deleteMany({
    where: {
      boardGameId: droppedId,
      tagId: { in: tags.map((tag) => tag.tagId) },
    },
  });
  await tx.boardGameTag.updateMany({
    where: { boardGameId: droppedId },
    data: { boardGameId: survivorId },
  });
}

/** Grundspiel-/Erweiterungs-Verknüpfungen in beide Richtungen, ohne
 * Duplikate und ohne Selbstbezug. */
async function moveCollections(tx: DbClient, { survivorId, droppedId }: Ids) {
  const rows = await tx.gameCollection.findMany({
    where: { OR: [{ baseGameId: droppedId }, { expansionId: droppedId }] },
  });
  if (rows.length === 0) return;
  const swap = (id: string) => (id === droppedId ? survivorId : id);
  await tx.gameCollection.deleteMany({
    where: { OR: [{ baseGameId: droppedId }, { expansionId: droppedId }] },
  });
  const data = rows
    .map((row) => ({
      baseGameId: swap(row.baseGameId),
      expansionId: swap(row.expansionId),
    }))
    .filter((row) => row.baseGameId !== row.expansionId);
  if (data.length > 0) {
    await tx.gameCollection.createMany({ data, skipDuplicates: true });
  }
}

/** In Schachteln enthaltene Erweiterungen (#1068), ohne Doppelung und ohne
 * Selbstbezug. Läuft, bevor die Exemplare umgehängt werden. */
async function moveIncludedExpansions(
  tx: DbClient,
  { survivorId, droppedId }: Ids,
) {
  const both = { in: [survivorId, droppedId] };
  await tx.gameCopyExpansion.deleteMany({
    where: { boardGameId: both, gameCopy: { boardGameId: both } },
  });
  await tx.gameCopyExpansion.deleteMany({
    where: {
      boardGameId: droppedId,
      gameCopy: { includedExpansions: { some: { boardGameId: survivorId } } },
    },
  });
  await tx.gameCopyExpansion.updateMany({
    where: { boardGameId: droppedId },
    data: { boardGameId: survivorId },
  });
}

/** Alternativnamen, die der verbleibende Titel schon hat, nicht doppelt. */
async function dropDuplicateAlternateNames(
  tx: DbClient,
  { survivorId, droppedId }: Ids,
) {
  const select = { id: true, name: true } as const;
  const survivor = await tx.boardGameAlternateName.findMany({
    where: { boardGameId: survivorId },
    select,
  });
  const dropped = await tx.boardGameAlternateName.findMany({
    where: { boardGameId: droppedId },
    select,
  });
  const taken = new Set(survivor.map((row) => row.name.trim().toLowerCase()));
  const duplicates = dropped.filter((row) =>
    taken.has(row.name.trim().toLowerCase()),
  );
  if (duplicates.length > 0) {
    await tx.boardGameAlternateName.deleteMany({
      where: { id: { in: duplicates.map((row) => row.id) } },
    });
  }
}

/** Verweise ohne Unique-Regel: einfach umhängen. */
async function moveSimpleReferences(
  tx: DbClient,
  { survivorId, droppedId }: Ids,
) {
  const move = {
    where: { boardGameId: droppedId },
    data: { boardGameId: survivorId },
  };
  await tx.gameCopy.updateMany(move);
  await tx.eventLoan.updateMany(move);
  await tx.lfgPost.updateMany(move);
  await tx.sparePartListing.updateMany(move);
  await tx.marketListing.updateMany(move);
  await tx.boardGameEan.updateMany(move);
  await tx.boardGameAlternateName.updateMany(move);
}

/** Alle Verweise in der richtigen Reihenfolge — Aufruf innerhalb der
 * Transaktion, vor dem Löschen des Titels. Liefert die entfallenen privaten
 * Inventarnummern. */
export async function moveTitleReferences(tx: DbClient, ids: Ids) {
  await moveVersions(tx, ids);
  const droppedPrivateInventoryNumbers = await moveCollectionEntries(tx, ids);
  await movePrivateEventLoans(tx, ids);
  await moveExplainerGames(tx, ids);
  await moveWantToPlay(tx, ids);
  await moveContributorsAndTags(tx, ids);
  await moveCollections(tx, ids);
  await moveIncludedExpansions(tx, ids);
  await dropDuplicateAlternateNames(tx, ids);
  await moveSimpleReferences(tx, ids);
  return droppedPrivateInventoryNumbers;
}

/** Was beim Zusammenführen umgehängt wird — für die Vorschau im Dialog. */
export async function countTitleReferences(
  db: DbClient,
  { survivorId, droppedId }: Ids,
) {
  const where = { boardGameId: droppedId };
  const [
    copies,
    collectionEntries,
    eventLoans,
    explainerGames,
    lfgPosts,
    marketListings,
    sparePartListings,
    duplicateEntries,
  ] = await Promise.all([
    db.gameCopy.count({ where }),
    db.privateGameCollectionEntry.count({ where }),
    db.eventLoan.count({ where }),
    db.explainerGame.count({ where }),
    db.lfgPost.count({ where }),
    db.marketListing.count({ where }),
    db.sparePartListing.count({ where }),
    db.privateGameCollectionEntry.findMany({
      where: {
        boardGameId: droppedId,
        meeple: {
          privateGameCollection: { some: { boardGameId: survivorId } },
        },
      },
      select: { privateInventoryNumber: true },
    }),
  ]);
  return {
    moves: {
      copies,
      collectionEntries,
      eventLoans,
      explainerGames,
      lfgPosts,
      marketListings,
      sparePartListings,
    },
    droppedPrivateInventoryNumbers: duplicateEntries.map(
      (entry) => entry.privateInventoryNumber,
    ),
  };
}
