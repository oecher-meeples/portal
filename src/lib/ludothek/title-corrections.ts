import { prisma } from "@/lib/utils/prisma";
import type { TitleCorrectionIssue } from "@/lib/ludothek/title-correction-issues";

export type TitleCorrectionRow = {
  id: string;
  slug: string;
  title: string;
  secondaryTitle: string | null;
  imageUrl: string | null;
  issues: TitleCorrectionIssue[];
};

/** Vereinsexemplar = nicht archiviert, ohne weiteren Statusfilter (#893). */
const UNVERSIONED_COPY_WHERE = { versionId: null, archivedAt: null };

/**
 * Unvollständig gepflegte Titel für die Seite „Korrekturen“ (#893): ohne EAN,
 * ohne Bild oder mit mindestens einem Vereinsexemplar ohne Version.
 */
export async function listTitlesNeedingCorrection(): Promise<
  TitleCorrectionRow[]
> {
  const titles = await prisma.boardGame.findMany({
    where: {
      OR: [
        { eans: { none: {} } },
        { imageUrl: null },
        { imageUrl: "" },
        { copies: { some: UNVERSIONED_COPY_WHERE } },
      ],
    },
    orderBy: { title: "asc" },
    select: {
      id: true,
      slug: true,
      title: true,
      secondaryTitle: true,
      imageUrl: true,
      _count: {
        select: {
          eans: true,
          copies: { where: UNVERSIONED_COPY_WHERE },
        },
      },
    },
  });

  return titles.map(({ _count, ...title }) => ({
    ...title,
    imageUrl: title.imageUrl || null,
    issues: [
      ...(_count.eans === 0 ? (["noEan"] as const) : []),
      ...(!title.imageUrl ? (["noImage"] as const) : []),
      ...(_count.copies > 0 ? (["copyWithoutVersion"] as const) : []),
    ],
  }));
}
