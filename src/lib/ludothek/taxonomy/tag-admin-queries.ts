import type { TagType } from "@prisma/client";
import { tagLabel, tagLabelKey } from "@/lib/ludothek/taxonomy/tags-read";
import { prisma } from "@/lib/utils/prisma";

export type AdminTagRow = {
  id: string;
  type: TagType;
  /** BGG-Originalname, nicht umbenennbar. */
  name: string;
  displayName: string | null;
  bggId: number | null;
  titleCount: number;
  /** Ein anderer Tag desselben Typs heißt genauso (#1162). */
  duplicateLabel: boolean;
};

export async function listTagsForAdmin(): Promise<AdminTagRow[]> {
  const rows = await prisma.tag.findMany({
    select: {
      id: true,
      type: true,
      name: true,
      displayName: true,
      bggId: true,
      _count: { select: { boardGames: true } },
    },
    orderBy: { name: "asc" },
  });

  const keyOf = (row: (typeof rows)[number]) =>
    `${row.type}:${tagLabelKey(tagLabel(row))}`;
  const labelCounts = new Map<string, number>();
  for (const row of rows) {
    labelCounts.set(keyOf(row), (labelCounts.get(keyOf(row)) ?? 0) + 1);
  }

  return rows.map((row) => {
    const { _count, ...fields } = row;
    return {
      ...fields,
      titleCount: _count.boardGames,
      duplicateLabel: labelCounts.get(keyOf(row))! > 1,
    };
  });
}
