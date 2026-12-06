"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { findActionActor } from "@/lib/auth/action-guards";
import { releaseBoardGameCovers } from "@/lib/ludothek/board-game-covers";
import { prisma } from "@/lib/utils/prisma";
import { actionErrorMessage, UserFacingError } from "@/lib/utils/action-result";

/**
 * Admin-Notfallwerkzeuge (#796): Spieletitel und Exemplare hart löschen,
 * samt aller Historie (Aufenthalte, Prüfungen, Event-Ausleihen). Dafür
 * braucht es zusätzlich zu `games:manage` die Berechtigung `admin:access`.
 * Jede Löschung steht in `GameDeletionLog`, geschrieben in derselben
 * Transaktion wie die Löschung selbst.
 */

export type DeletionImpact = {
  title: string;
  /** Exemplare, die mit gelöscht werden (bei einem Exemplar: 1). */
  copies: number;
  holdings: number;
  checks: number;
  eventLoans: number;
  /** Nur bei Titeln: Einträge privater Sammlungen (blockieren die Löschung). */
  privateEntries: number;
};

async function requireEmergencyActor() {
  const actor = await findActionActor("games:manage");
  if (!actor) return null;
  const admin = await findActionActor("admin:access");
  return admin ? actor : null;
}

type Counter = Pick<
  typeof prisma,
  "gameHolding" | "gameCopyCheck" | "eventLoan"
>;

async function countCopyHistory(tx: Counter, copyIds: string[]) {
  const where = { gameCopyId: { in: copyIds } };
  const [holdings, checks, eventLoans] = await Promise.all([
    tx.gameHolding.count({ where }),
    tx.gameCopyCheck.count({ where }),
    tx.eventLoan.count({ where }),
  ]);
  return { holdings, checks, eventLoans };
}

/** Was eine Löschung mitnehmen würde — Grundlage des Bestätigungsdialogs. */
export async function previewGameCopyDeletion(
  copyId: string,
): Promise<DeletionImpact | { error: string }> {
  if (!(await requireEmergencyActor())) return { error: "Keine Berechtigung." };

  const copy = await prisma.gameCopy.findUnique({
    where: { id: copyId },
    select: { boardGame: { select: { title: true } } },
  });
  if (!copy) return { error: "Exemplar nicht gefunden." };

  return {
    title: copy.boardGame.title,
    copies: 1,
    ...(await countCopyHistory(prisma, [copyId])),
    privateEntries: 0,
  };
}

export async function previewBoardGameDeletion(
  boardGameId: string,
): Promise<DeletionImpact | { error: string }> {
  if (!(await requireEmergencyActor())) return { error: "Keine Berechtigung." };

  const game = await prisma.boardGame.findUnique({
    where: { id: boardGameId },
    select: {
      title: true,
      copies: { select: { id: true } },
      _count: { select: { privateCollectionEntries: true } },
    },
  });
  if (!game) return { error: "Spiel nicht gefunden." };

  return {
    title: game.title,
    copies: game.copies.length,
    ...(await countCopyHistory(
      prisma,
      game.copies.map((copy) => copy.id),
    )),
    privateEntries: game._count.privateCollectionEntries,
  };
}

function revalidateAll(slug: string | null) {
  revalidatePath("/ludothek");
  if (slug) revalidatePath(`/ludothek/${slug}`);
  revalidatePath("/admin/bestand");
}

/** Löscht ein Exemplar unwiderruflich samt Historie. */
export async function deleteGameCopy(copyId: string) {
  const actor = await requireEmergencyActor();
  if (!actor) return { error: "Keine Berechtigung." };

  try {
    const slug = await prisma.$transaction(async (tx) => {
      const copy = await tx.gameCopy.findUnique({
        where: { id: copyId },
        select: {
          inventoryNumber: true,
          boardGame: { select: { title: true, slug: true } },
        },
      });
      if (!copy) throw new UserFacingError("Exemplar nicht gefunden.");

      const history = await countCopyHistory(tx, [copyId]);
      await tx.gameDeletionLog.create({
        data: {
          deletedByMeepleId: actor.meeple.id,
          deletedByName: actor.meeple.displayName,
          kind: "COPY",
          title: copy.boardGame.title,
          inventoryNumber: copy.inventoryNumber,
          copiesCount: 1,
          holdingsCount: history.holdings,
          checksCount: history.checks,
          eventLoansCount: history.eventLoans,
        },
      });
      // Aufenthalte, Prüfungen und Event-Ausleihen hängen per `onDelete:
      // Cascade` am Exemplar und gehen mit.
      await tx.gameCopy.delete({ where: { id: copyId } });
      return copy.boardGame.slug;
    });
    revalidateAll(slug);
    return { success: true as const };
  } catch (caught) {
    return { error: actionErrorMessage(caught) };
  }
}

/**
 * Löscht einen einzelnen Aufenthalt aus der Historie eines Exemplars.
 * War er der aktuelle (offen), wird der vorherige wieder zum aktuellen,
 * damit das Exemplar nicht ohne Standort dasteht.
 */
export async function deleteGameHolding(holdingId: string) {
  const actor = await requireEmergencyActor();
  if (!actor) return { error: "Keine Berechtigung." };

  try {
    const slug = await prisma.$transaction(async (tx) => {
      const holding = await tx.gameHolding.findUnique({
        where: { id: holdingId },
        select: {
          gameCopyId: true,
          startedAt: true,
          endedAt: true,
          gameCopy: {
            select: {
              inventoryNumber: true,
              boardGame: { select: { title: true, slug: true } },
            },
          },
        },
      });
      if (!holding) throw new UserFacingError("Aufenthalt nicht gefunden.");

      await tx.gameDeletionLog.create({
        data: {
          deletedByMeepleId: actor.meeple.id,
          deletedByName: actor.meeple.displayName,
          kind: "HOLDING",
          title: holding.gameCopy.boardGame.title,
          inventoryNumber: holding.gameCopy.inventoryNumber,
          holdingsCount: 1,
        },
      });
      await tx.gameHolding.delete({ where: { id: holdingId } });

      if (!holding.endedAt) {
        const previous = await tx.gameHolding.findFirst({
          where: {
            gameCopyId: holding.gameCopyId,
            startedAt: { lte: holding.startedAt },
          },
          orderBy: { startedAt: "desc" },
          select: { id: true },
        });
        if (previous) {
          await tx.gameHolding.update({
            where: { id: previous.id },
            data: { endedAt: null },
          });
        }
      }
      return holding.gameCopy.boardGame.slug;
    });
    revalidateAll(slug);
    return { success: true as const };
  } catch (caught) {
    return { error: actionErrorMessage(caught) };
  }
}

/** Löscht einen Titel samt aller Exemplare und deren Historie. Einträge
 * privater Sammlungen (`onDelete: Restrict`) blockieren: sie gehören den
 * Mitgliedern, nicht dem Bestand. */
export async function deleteBoardGame(boardGameId: string) {
  const actor = await requireEmergencyActor();
  if (!actor) return { error: "Keine Berechtigung." };

  try {
    const { slug, imageUrl } = await prisma.$transaction(async (tx) => {
      const game = await tx.boardGame.findUnique({
        where: { id: boardGameId },
        select: {
          title: true,
          slug: true,
          imageUrl: true,
          copies: { select: { id: true } },
          _count: { select: { privateCollectionEntries: true } },
        },
      });
      if (!game) throw new UserFacingError("Spiel nicht gefunden.");
      if (game._count.privateCollectionEntries > 0) {
        throw new UserFacingError(
          `Der Titel steht in ${game._count.privateCollectionEntries} privaten Sammlungen und lässt sich nicht löschen.`,
        );
      }

      const copyIds = game.copies.map((copy) => copy.id);
      const history = await countCopyHistory(tx, copyIds);
      await tx.gameDeletionLog.create({
        data: {
          deletedByMeepleId: actor.meeple.id,
          deletedByName: actor.meeple.displayName,
          kind: "TITLE",
          title: game.title,
          copiesCount: copyIds.length,
          holdingsCount: history.holdings,
          checksCount: history.checks,
          eventLoansCount: history.eventLoans,
        },
      });
      // `GameCopy.boardGameId` ist `Restrict`: erst die Exemplare, dann der
      // Titel (Historie geht per Cascade mit den Exemplaren).
      await tx.gameCopy.deleteMany({ where: { boardGameId } });
      await tx.boardGame.delete({ where: { id: boardGameId } });
      return { slug: game.slug, imageUrl: game.imageUrl };
    });
    await releaseBoardGameCovers([imageUrl]);
    revalidateAll(slug);
    return { success: true as const };
  } catch (caught) {
    if (
      caught instanceof Prisma.PrismaClientKnownRequestError &&
      caught.code === "P2003"
    ) {
      return {
        error:
          "Der Titel wird noch von anderen Daten verwendet und lässt sich nicht löschen.",
      };
    }
    return { error: actionErrorMessage(caught) };
  }
}
