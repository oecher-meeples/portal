"use server";

import { revalidatePath } from "next/cache";
import { BoardGameKind, type RuleBookLanguage } from "@prisma/client";
import { findActionActor } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import {
  rehostBoardGameCover,
  releaseBoardGameCovers,
} from "@/lib/ludothek/board-game-covers";
import {
  normaliseAndValidateEans,
  rethrowEanConflict,
  replaceBoardGameEans,
} from "@/lib/ludothek/board-game-eans";
import {
  applyOwnerChanges,
  findTitleConflicts,
  type OwnerChange,
} from "@/lib/ludothek/title-conflicts";
import { TITLE_CONFLICT_FIELD_LABELS } from "@/lib/ludothek/title-conflict-fields";
import { UserFacingError } from "@/lib/utils/action-result";
import { keepAsAlternateNames } from "@/lib/ludothek/keep-alternate-names";
import {
  IN_INVENTORY_WHERE,
  isCatalogStub,
  NOT_CATALOG_STUB_WHERE,
} from "@/lib/ludothek/board-game-stub";
import { ensureMeeple } from "@/lib/members/meeples";
import { createGameCopyTx } from "@/lib/ludothek/game-copies";
import {
  resolveCopyPlacement,
  resolveOwnVereinsmitgliedIdForPlacement,
  type CopyPlacementInput,
} from "@/lib/ludothek/game-copy-placement";
import { replaceAuthorIllustratorLinksByName } from "@/lib/ludothek/taxonomy/contributors";
import { replaceTitleTagsByLabel } from "@/lib/ludothek/taxonomy/tags";
import { upsertBoardGameVersion } from "@/lib/ludothek/taxonomy/versions";
import {
  CONTRIBUTOR_LINKS_INCLUDE,
  contributorNamesByRole,
} from "@/lib/ludothek/taxonomy/contributors-read";
import {
  TAG_LINKS_INCLUDE,
  tagLabelsByType,
} from "@/lib/ludothek/taxonomy/tags-read";
import {
  type BoardGameTitleInput,
  findOrCreateBoardGameTitle,
  toBoardGameTitleData,
  uniqueBoardGameSlug,
  validateBoardGameTitleInput,
} from "@/lib/ludothek/board-game-title-lookup";

// `findOrCreateBoardGameTitle`/`uniqueBoardGameSlug` leben in
// `board-game-title-lookup.ts`, damit `prisma/seed.ts` (per `tsx` direkt
// ausgeführt) sie ohne den `server-only`-Guard aus `meeples.ts` importieren
// kann, den dieses Modul über `ensureMeeple` transitiv zieht (#241).
export type { BoardGameTitleInput };
export { findOrCreateBoardGameTitle, uniqueBoardGameSlug };

export type CreateBoardGameInput = BoardGameTitleInput & {
  condition?: string | null;
  /** Regelheft-Sprache(n) der ersten Kopie (#188). */
  ruleBookLanguages?: RuleBookLanguage[];
  /** Initial standort for the first copy — defaults to "Unsortiert" when
   * omitted (#121/#122). `self` places it directly with the creator. */
  placement?: CopyPlacementInput;
  /** Ungefiltert aus BGGs `name type="alternate"` (#187) — nur bei einem
   * wirklich neuen Titel angelegt, siehe `willReuseByBggId` unten. Beim
   * Anlegen eines weiteren Exemplars eines bereits bekannten `bggId`-Titels
   * würden diese sonst bei jedem Mal dupliziert. */
  alternateNames?: string[];
  /** Inventarnummer (#270, ganzzahlig seit #543) — beim Massenimport direkt
   * mitgegeben statt nur vorbelegt, siehe `bulkImportBoardGames()` (#289). */
  inventoryNumber?: number | null;
  /** Wert und „Erhalten am" der ersten Kopie (#615). */
  valueCents?: number | null;
  acquiredOn?: Date | null;
};

/** Maps an EAN uniqueness violation (checked or raced) and other deliberate
 * rejections to their message; rethrows anything else. */
async function eanConflictMessage(
  error: unknown,
  eans: readonly string[],
  excludeBoardGameId?: string,
) {
  try {
    await rethrowEanConflict(error, eans, excludeBoardGameId);
  } catch (mapped) {
    if (mapped instanceof UserFacingError) return mapped.message;
    throw mapped;
  }
  throw error;
}

/** Revalidates the Ludothek and each title's own route. */
async function revalidateTitlePaths(boardGameIds: string[]) {
  const games = await prisma.boardGame.findMany({
    where: { id: { in: boardGameIds } },
    select: { slug: true },
  });

  revalidatePath("/ludothek");
  for (const game of games) {
    revalidatePath(`/ludothek/${game.slug}`);
  }
}

/** New title + its first physical copy, in one transaction. */
export async function createBoardGame(input: CreateBoardGameInput) {
  const user = (await findActionActor("games:manage"))?.user;
  if (!user) {
    return { error: "Keine Berechtigung." };
  }

  const validationError = validateBoardGameTitleInput(input);
  if (validationError) {
    return {
      error: validationError.message,
      invalidEan: validationError.invalidEan,
    };
  }

  // Ein bekannter bggId reusest den vorhandenen Titel ohnehin (siehe
  // `findOrCreateBoardGameTitle`) — kein Duplikat. Ohne diesen Fall würde
  // `findOrCreateBoardGameTitle` einen neuen, gleichnamigen Titel anlegen;
  // das verhindern wir hier hart, statt es nur im Dialog zu warnen (#183).
  const reused = input.bggId
    ? await prisma.boardGame.findUnique({
        where: { bggId: input.bggId },
        select: { id: true, imageUrl: true },
      })
    : null;
  const willReuseByBggId = Boolean(reused);

  if (!willReuseByBggId) {
    const collision = await findTitleOnlyMatch(input.title);
    if (collision) {
      return {
        error: `„${collision.title}“ existiert bereits im Bestand. Bitte über „Weiteres Exemplar anlegen“ eine weitere Kopie dieses Titels anlegen, statt einen zweiten Titel mit demselben Namen zu erzeugen.`,
      };
    }
  }

  const actor = await ensureMeeple(user);

  const resolvedOwn = await resolveOwnVereinsmitgliedIdForPlacement(
    input.placement,
    actor.id,
  );
  if ("error" in resolvedOwn) return { error: resolvedOwn.error };
  const placement = resolveCopyPlacement(
    input.placement,
    resolvedOwn.vereinsmitgliedId,
  );

  const eans = normaliseAndValidateEans(input.eans).eans;
  let created;
  try {
    created = await prisma.$transaction(async (tx) => {
      const title = await findOrCreateBoardGameTitle(input, tx);

      if (!willReuseByBggId && input.alternateNames?.length) {
        await tx.boardGameAlternateName.createMany({
          data: input.alternateNames.map((name) => ({
            boardGameId: title.id,
            name,
          })),
        });
      }

      const versionId = input.version
        ? (await upsertBoardGameVersion(tx, title.id, input.version)).id
        : null;
      const copy = await createGameCopyTx(tx, {
        boardGameId: title.id,
        boardGameTitle: title.title,
        versionId,
        condition: input.condition,
        ruleBookLanguages: input.ruleBookLanguages,
        actorId: actor.id,
        placement,
        inventoryNumber: input.inventoryNumber,
        valueCents: input.valueCents,
        acquiredOn: input.acquiredOn,
      });
      return { copy, boardGameId: title.id, boardGameSlug: title.slug };
    });
  } catch (error) {
    return { error: await eanConflictMessage(error, eans) };
  }
  const { copy, boardGameId, boardGameSlug } = created;
  await rehostBoardGameCover(boardGameId);
  await releaseBoardGameCovers([reused?.imageUrl]);

  revalidatePath("/ludothek");
  revalidatePath("/admin/bestand");
  // `boardGameId`/`boardGameSlug` let callers auto-select or deep-link the
  // newly created title, e.g. the nested "Spiel anlegen" flow from
  // `AssignExpansionDialog`s Combobox (#204) or the Massenimport-Ergebnisliste (#186).
  return {
    success: true as const,
    id: copy.id,
    boardGameId,
    boardGameSlug,
  };
}

/** `ownerChanges`: entschiedene Kollisionen, bei denen der bisherige Besitzer
 * den Wert verliert. Offene Kollisionen kommen als `conflicts` zurück. */
export async function updateBoardGame(
  id: string,
  input: BoardGameTitleInput,
  ownerChanges: OwnerChange[] = [],
) {
  const user = (await findActionActor("games:manage"))?.user;
  if (!user) {
    return { error: "Keine Berechtigung." };
  }

  const validationError = validateBoardGameTitleInput(input);
  if (validationError) {
    return {
      error: validationError.message,
      invalidEan: validationError.invalidEan,
    };
  }

  const eans = normaliseAndValidateEans(input.eans).eans;
  const conflicts = await findTitleConflicts(
    id,
    { bggId: input.bggId, eans },
    ownerChanges,
  );
  if (conflicts.length > 0) {
    const [{ field, value, owner }] = conflicts;
    return {
      error: `Die ${TITLE_CONFLICT_FIELD_LABELS[field]} ${value} gehört bereits zum Titel „${owner.title}“.`,
      conflicts,
    };
  }

  const previous = await prisma.boardGame.findUnique({
    where: { id },
    select: { imageUrl: true },
  });

  let game;
  try {
    game = await prisma.$transaction(async (tx) => {
      await applyOwnerChanges(tx, ownerChanges);
      const updated = await tx.boardGame.update({
        where: { id },
        data: { title: input.title, ...toBoardGameTitleData(input) },
      });
      await replaceAuthorIllustratorLinksByName(tx, id, {
        author: input.author ?? [],
        illustrator: input.illustrator ?? [],
      });
      await replaceTitleTagsByLabel(tx, id, {
        mechanics: input.mechanics ?? [],
        categories: input.categories ?? [],
      });
      await replaceBoardGameEans(tx, id, eans);
      await keepAsAlternateNames(tx, id, input.keepAsAlternateNames ?? [], [
        input.title,
        input.secondaryTitle,
      ]);
      return updated;
    });
  } catch (error) {
    return { error: await eanConflictMessage(error, eans, id) };
  }
  await rehostBoardGameCover(id);
  await releaseBoardGameCovers([previous?.imageUrl]);

  revalidatePath("/ludothek");
  revalidatePath(`/ludothek/${game.slug}`);
  revalidatePath("/admin/bestand");
  if (ownerChanges.length > 0) {
    await revalidateTitlePaths(ownerChanges.map((change) => change.ownerId));
  }
  return { success: true as const };
}

/**
 * Lädt die vollen Titel-Felder eines bestehenden Titels — Grundlage für
 * „Titel laden" im Anlegen-Dialog: statt die Eingabe bei einem erkannten
 * Duplikat zu verwerfen, übernimmt der Admin die echten Bestandsdaten und
 * kann sie korrigieren (#183).
 */
export async function getBoardGameTitleForEdit(id: string) {
  const user = (await findActionActor("games:manage"))?.user;
  if (!user) return null;

  const record = await prisma.boardGame.findUnique({
    where: { id },
    select: {
      title: true,
      secondaryTitle: true,
      eans: { select: { ean: true }, orderBy: { createdAt: "asc" } },
      kind: true,
      languageDependence: true,
      bggId: true,
      minPlayers: true,
      maxPlayers: true,
      playTimeMinutes: true,
      weight: true,
      averageRating: true,
      imageUrl: true,
      description: true,
      explainerVideoUrl: true,
      contributors: CONTRIBUTOR_LINKS_INCLUDE,
      tags: TAG_LINKS_INCLUDE,
      yearPublished: true,
      traits: true,
      notes: true,
    },
  });
  if (!record) return null;

  const { contributors, tags, eans, ...rest } = record;
  return {
    ...rest,
    eans: eans.map((row) => row.ean),
    ...contributorNamesByRole(contributors),
    ...tagLabelsByType(tags),
  };
}

export type DuplicateBoardGameMatch = { id: string; title: string };

/** Case-insensitive exakter Titel-Match, ohne Permission-Check — interner
 * Baustein für `findDuplicateBoardGame` (Client-Warnung) und den
 * Server-seitigen Hard-Block in `createBoardGame` (#183). */
async function findTitleOnlyMatch(
  title: string,
): Promise<DuplicateBoardGameMatch | null> {
  const trimmedTitle = title.trim();
  if (!trimmedTitle) return null;

  return prisma.boardGame.findFirst({
    where: {
      title: { equals: trimmedTitle, mode: "insensitive" },
      ...NOT_CATALOG_STUB_WHERE,
    },
    select: { id: true, title: true },
  });
}

/**
 * Prüft, ob dieser Titel (per `bggId` oder exaktem Titel, case-insensitive)
 * bereits im Bestand existiert — Grundlage für die "weiteres Exemplar
 * anlegen"-Warnung im Anlegen-Dialog (#183).
 */
export async function findDuplicateBoardGame(
  title: string,
  bggId?: number | null,
): Promise<DuplicateBoardGameMatch | null> {
  const user = (await findActionActor("games:manage"))?.user;
  if (!user) return null;

  if (bggId) {
    const byBggId = await prisma.boardGame.findUnique({
      where: { bggId },
      select: {
        id: true,
        title: true,
        description: true,
        minPlayers: true,
        maxPlayers: true,
      },
    });
    if (byBggId && !isCatalogStub(byBggId)) {
      return { id: byBggId.id, title: byBggId.title };
    }
  }

  return findTitleOnlyMatch(title);
}
/** Manual base game ↔ expansion assignment, see #30 — BGG import is blocked by #12. */
export async function assignExpansion(baseGameId: string, expansionId: string) {
  const user = (await findActionActor("games:manage"))?.user;
  if (!user) {
    return { error: "Keine Berechtigung." };
  }

  if (baseGameId === expansionId) {
    return { error: "Ein Spiel kann nicht seine eigene Erweiterung sein." };
  }

  await prisma.gameCollection.upsert({
    where: { baseGameId_expansionId: { baseGameId, expansionId } },
    update: {},
    create: { baseGameId, expansionId },
  });

  // The assigned title is an expansion by definition — set `kind` if the
  // BGG import didn't already (no fallback on removal, see #30).
  await prisma.boardGame.updateMany({
    where: {
      id: expansionId,
      kind: { not: BoardGameKind.BOARDGAME_EXPANSION },
    },
    data: { kind: BoardGameKind.BOARDGAME_EXPANSION },
  });

  await revalidateTitlePaths([baseGameId, expansionId]);
  return { success: true as const };
}

/**
 * Candidate titles for the assignment dialog (#30): base-game candidates
 * (`gameKind` is an expansion) must themselves be a BOARDGAME; expansion
 * candidates (game is a base game) can be any kind — BGG import is blocked
 * (#12), so `kind` isn't reliably set on every title yet.
 */
export async function findExpansionAssignmentOptions(
  gameKind: BoardGameKind,
  excludeIds: string[],
) {
  const isExpansion = gameKind === BoardGameKind.BOARDGAME_EXPANSION;

  return prisma.boardGame.findMany({
    where: {
      id: { notIn: excludeIds },
      ...IN_INVENTORY_WHERE,
      ...(isExpansion ? { kind: BoardGameKind.BOARDGAME } : {}),
    },
    select: { id: true, title: true },
    orderBy: { title: "asc" },
  });
}

export async function removeExpansionAssignment(
  baseGameId: string,
  expansionId: string,
) {
  const user = (await findActionActor("games:manage"))?.user;
  if (!user) {
    return { error: "Keine Berechtigung." };
  }

  await prisma.gameCollection.deleteMany({
    where: { baseGameId, expansionId },
  });
  // Ohne Zuordnung liegt die Erweiterung auch in keiner Schachtel (#1068).
  await prisma.gameCopyExpansion.deleteMany({
    where: { boardGameId: expansionId, gameCopy: { boardGameId: baseGameId } },
  });

  await revalidateTitlePaths([baseGameId, expansionId]);
  return { success: true as const };
}
