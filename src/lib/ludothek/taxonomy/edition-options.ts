import type { Prisma } from "@prisma/client";
import { describeVersion } from "@/lib/ludothek/taxonomy/version-label";

/** Eine gespeicherte Edition als Auswahl-Eintrag. */
export type EditionOption = {
  id: string;
  /** Anzeigetext, z. B. „Heidelberger Spieleverlag · German (2015)“. */
  label: string;
  /** BGG-Sprachnamen und Verlage einzeln — für die Filter der Auswahl (#1060). */
  languages: string[];
  publishers: string[];
};

export const EDITION_OPTION_SELECT = {
  id: true,
  name: true,
  yearPublished: true,
  languages: true,
  publishers: { select: { contributor: { select: { name: true } } } },
} satisfies Prisma.BoardGameVersionSelect;

type EditionRecord = Prisma.BoardGameVersionGetPayload<{
  select: typeof EDITION_OPTION_SELECT;
}>;

export function toEditionOption(version: EditionRecord): EditionOption {
  const publishers = version.publishers.map((p) => p.contributor.name);
  return {
    id: version.id,
    languages: version.languages,
    publishers,
    label: describeVersion({
      publishers,
      languages: version.languages,
      yearPublished: version.yearPublished,
      name: version.name,
    }),
  };
}
