"use server";

import { revalidatePath } from "next/cache";
import { findActionActor } from "@/lib/auth/action-guards";
import { uniqueBoardGameSlug } from "@/lib/ludothek/board-game-title-lookup";
import { getBoardGameTitleForEdit } from "@/lib/ludothek/board-games";
import { prisma } from "@/lib/utils/prisma";

const COPY_SUFFIX = " (Kopie)";

/**
 * Dupliziert einen Titel ohne BGG-ID für deutlich abweichende Ausgaben, die
 * sich eine BGG-ID teilen (#1069). Übernommen werden die Stammdaten samt
 * Mitwirkenden, Tags und Alternativtiteln; BGG-ID, EANs und Slug nicht.
 * Exemplare, Ausleihzahlen und Erklärbären bleiben beim Original. Das Cover
 * zeigt auf dasselbe Bild — gelöscht wird es erst, wenn kein Titel mehr darauf
 * verweist.
 */
export async function copyBoardGameTitleWithoutBgg(sourceId: string) {
  const user = (await findActionActor("games:manage"))?.user;
  if (!user) return { error: "Keine Berechtigung." };

  const source = await prisma.boardGame.findUnique({
    where: { id: sourceId },
    include: { contributors: true, tags: true, alternateNames: true },
  });
  if (!source) return { error: "Titel wurde nicht gefunden." };

  const title = `${source.title}${COPY_SUFFIX}`;
  const created = await prisma.$transaction(async (tx) =>
    tx.boardGame.create({
      data: {
        title,
        slug: await uniqueBoardGameSlug(tx, title),
        secondaryTitle: source.secondaryTitle,
        kind: source.kind,
        minPlayers: source.minPlayers,
        maxPlayers: source.maxPlayers,
        playTimeMinutes: source.playTimeMinutes,
        weight: source.weight,
        averageRating: source.averageRating,
        imageUrl: source.imageUrl,
        description: source.description,
        explainerVideoUrl: source.explainerVideoUrl,
        languageDependence: source.languageDependence,
        yearPublished: source.yearPublished,
        traits: source.traits,
        notes: source.notes,
        contributors: {
          create: source.contributors.map(({ contributorId, role }) => ({
            contributorId,
            role,
          })),
        },
        tags: { create: source.tags.map(({ tagId }) => ({ tagId })) },
        alternateNames: {
          create: source.alternateNames.map(({ name, note }) => ({
            name,
            note,
          })),
        },
      },
    }),
  );

  revalidatePath("/ludothek");
  revalidatePath("/admin/bestand");

  const record = await getBoardGameTitleForEdit(created.id);
  if (!record) return { error: "Die Kopie konnte nicht geladen werden." };
  return {
    success: true as const,
    game: { boardGameId: created.id, ...record },
  };
}
