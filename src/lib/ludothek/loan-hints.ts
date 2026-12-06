import { BoardGameTrait } from "@prisma/client";
import { prisma } from "@/lib/utils/prisma";
import { UserFacingError } from "@/lib/utils/action-result";
import {
  CHECK_REPORT_QUERY,
  openCheckReports,
} from "@/lib/ludothek/open-check-reports";
import type { LoanHint } from "@/lib/ludothek/loan-hint-types";
import type { EventLoanTarget } from "@/lib/events/event-loan-open";

const TITLE_SELECT = { title: true, traits: true } as const;

type Title = { title: string; traits: BoardGameTrait[] };

const needsApp = (game: Title) =>
  game.traits.includes(BoardGameTrait.DIGITAL_HYBRID);

/** Liefert je Titel den App-Hinweis; der Ausleih-Text wird nur bei Bedarf geladen. */
async function appHints(games: Title[]) {
  const text = games.some(needsApp)
    ? await prisma.boardGameTraitText.findUnique({
        where: { trait: BoardGameTrait.DIGITAL_HYBRID },
        select: { loanMessage: true },
      })
    : null;
  return (game: Title) =>
    needsApp(game) ? { message: text?.loanMessage ?? null } : null;
}

/** Hinweise je Vereinsexemplar, in der Reihenfolge der Anfrage. */
export async function loadLoanHints(
  gameCopyIds: string[],
): Promise<LoanHint[]> {
  const copies = await prisma.gameCopy.findMany({
    where: { id: { in: gameCopyIds } },
    select: {
      id: true,
      inventoryNumber: true,
      boardGame: { select: TITLE_SELECT },
      checks: CHECK_REPORT_QUERY,
    },
  });
  const appRequired = await appHints(copies.map((copy) => copy.boardGame));
  const byId = new Map(copies.map((copy) => [copy.id, copy]));
  return gameCopyIds.map((id) => {
    const copy = byId.get(id);
    if (!copy) throw new UserFacingError("Exemplar wurde nicht gefunden.");
    return {
      title: copy.boardGame.title,
      inventoryNumber: copy.inventoryNumber,
      appRequired: appRequired(copy.boardGame),
      reports: openCheckReports(copy.checks),
    };
  });
}

/** Nur der App-Hinweis eines Titels. */
export async function loadTitleHint(boardGame: Title): Promise<LoanHint> {
  const appRequired = await appHints([boardGame]);
  return {
    title: boardGame.title,
    inventoryNumber: null,
    appRequired: appRequired(boardGame),
    reports: [],
  };
}

/** Wie `loadLoanHints`, auch für private Exemplare — die haben keine Kontrollen. */
export async function loadLoanHint(target: EventLoanTarget): Promise<LoanHint> {
  if ("gameCopyId" in target) {
    const [hint] = await loadLoanHints([target.gameCopyId]);
    return hint;
  }
  const entry = await prisma.privateGameCollectionEntry.findUnique({
    where: { id: target.privateEntryId },
    select: { boardGame: { select: TITLE_SELECT } },
  });
  if (!entry) throw new UserFacingError("Exemplar wurde nicht gefunden.");
  return loadTitleHint(entry.boardGame);
}
