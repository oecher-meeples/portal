import type { Prisma, RuleBookLanguage } from "@prisma/client";
import { prisma } from "@/lib/utils/prisma";
import { NOT_CATALOG_STUB_WHERE } from "@/lib/ludothek/board-game-stub";
import { acquiredOnToInput } from "@/lib/ludothek/game-copy-acquisition";
import {
  EDITION_OPTION_SELECT,
  toEditionOption,
  type EditionOption,
} from "@/lib/ludothek/taxonomy/edition-options";

export type CorrectionCopy = {
  id: string;
  inventoryNumber: number | null;
  versionId: string | null;
  displayLanguage: string | null;
  ruleBookLanguages: RuleBookLanguage[];
  condition: string | null;
  valueCents: number | null;
  /** `JJJJ-MM-TT` */
  acquiredOn: string | null;
};

/** Privates Exemplar (BGG-Import) — auf „Korrekturen“ nur lesbar. */
export type CorrectionPrivateCopy = {
  id: string;
  privateInventoryNumber: number;
  versionId: string | null;
};

export type CorrectionRow = {
  id: string;
  slug: string;
  title: string;
  secondaryTitle: string | null;
  alternateNames: string[];
  bggId: number | null;
  imageUrl: string | null;
  eans: string[];
  versions: EditionOption[];
  /** Nur nicht archivierte Vereinsexemplare. */
  copies: CorrectionCopy[];
  privateCopies: CorrectionPrivateCopy[];
};

/** Vereinsexemplar = nicht archiviert, ohne weiteren Statusfilter (#893). */
const CLUB_COPY_WHERE = { archivedAt: null };
/** Fremde Sammlungen nur, wenn ihr Meeple sie sichtbar geschaltet hat. */
const VISIBLE_ENTRY_WHERE = { meeple: { privateCollectionVisible: true } };

const CORRECTION_TITLE_WHERE: Prisma.BoardGameWhereInput = {
  OR: [
    { copies: { some: CLUB_COPY_WHERE } },
    { privateCollectionEntries: { some: VISIBLE_ENTRY_WHERE } },
    // Ohne Exemplare — reine Want-to-Play-Stubs (#637) gehören nicht dazu.
    {
      AND: [
        { copies: { none: CLUB_COPY_WHERE } },
        { privateCollectionEntries: { none: {} } },
        NOT_CATALOG_STUB_WHERE,
      ],
    },
  ],
};

/**
 * Alle Titel für die Arbeitsfläche „Korrekturen“ (#1010). Gefiltert wird im
 * Client (`title-correction-filters.ts`), damit ein Titel beim Bearbeiten
 * stehen bleiben kann, auch wenn er den Filter nicht mehr erfüllt.
 */
export async function listCorrectionTitles(): Promise<CorrectionRow[]> {
  const titles = await prisma.boardGame.findMany({
    where: CORRECTION_TITLE_WHERE,
    orderBy: [{ title: "asc" }, { id: "asc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      secondaryTitle: true,
      bggId: true,
      imageUrl: true,
      alternateNames: { select: { name: true } },
      eans: { select: { ean: true }, orderBy: { createdAt: "asc" } },
      versions: {
        select: EDITION_OPTION_SELECT,
        orderBy: { createdAt: "asc" },
      },
      copies: {
        where: CLUB_COPY_WHERE,
        orderBy: [{ inventoryNumber: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          inventoryNumber: true,
          versionId: true,
          displayLanguage: true,
          ruleBookLanguages: true,
          condition: true,
          valueCents: true,
          acquiredOn: true,
        },
      },
      privateCollectionEntries: {
        where: VISIBLE_ENTRY_WHERE,
        orderBy: { privateInventoryNumber: "asc" },
        select: { id: true, privateInventoryNumber: true, versionId: true },
      },
    },
  });

  return titles.map(({ alternateNames, eans, versions, copies, ...title }) => {
    const { privateCollectionEntries, ...rest } = title;
    return {
      ...rest,
      imageUrl: rest.imageUrl || null,
      alternateNames: alternateNames.map((row) => row.name),
      eans: eans.map((row) => row.ean),
      versions: versions.map(toEditionOption),
      copies: copies.map((copy) => ({
        ...copy,
        acquiredOn: copy.acquiredOn ? acquiredOnToInput(copy.acquiredOn) : null,
      })),
      privateCopies: privateCollectionEntries,
    };
  });
}
