import { BoardGameTrait } from "@prisma/client";
import { prisma } from "@/lib/utils/prisma";
import { UserFacingError } from "@/lib/utils/action-result";
import type { EventLoanTarget } from "@/lib/events/event-loan-open";
import {
  hasEventLoanWarning,
  type EventLoanCompleteness,
  type EventLoanDirection,
  type EventLoanNotice,
} from "@/lib/events/event-loan-notice-types";
import {
  GAME_COPY_CHECK_RESULT_LABELS,
  type GameCopyCheckResultKey,
} from "@/lib/ludothek/game-issue";

export { hasEventLoanWarning };
export type { EventLoanDirection, EventLoanNotice };

const TITLE_SELECT = { title: true, traits: true } as const;

type CheckedCopy = {
  needsCompletenessCheck: boolean;
  condition: string | null;
  checks: {
    result: GameCopyCheckResultKey;
    note: string | null;
    checkedAt: Date;
  }[];
};

/** `null`, wenn nichts zu melden ist: kontrolliert, vollständig, ohne Bemerkung. */
function completenessOf(copy: CheckedCopy): EventLoanCompleteness | null {
  const check = copy.checks[0];
  const remark = check?.note ?? copy.condition;
  const incomplete = check !== undefined && check.result !== "COMPLETE";
  if (!copy.needsCompletenessCheck && !incomplete && !remark) return null;
  return {
    checkPending: copy.needsCompletenessCheck,
    lastCheck: check
      ? {
          resultLabel: GAME_COPY_CHECK_RESULT_LABELS[check.result],
          checkedAt: check.checkedAt,
        }
      : null,
    remark,
  };
}

async function loadTarget(target: EventLoanTarget) {
  if ("gameCopyId" in target) {
    const copy = await prisma.gameCopy.findUnique({
      where: { id: target.gameCopyId },
      select: {
        boardGame: { select: TITLE_SELECT },
        needsCompletenessCheck: true,
        condition: true,
        checks: {
          orderBy: { checkedAt: "desc" },
          take: 1,
          select: { result: true, note: true, checkedAt: true },
        },
      },
    });
    return copy
      ? { boardGame: copy.boardGame, completeness: completenessOf(copy) }
      : null;
  }
  // Private Exemplare haben keine Kontrollen.
  const entry = await prisma.privateGameCollectionEntry.findUnique({
    where: { id: target.privateEntryId },
    select: { boardGame: { select: TITLE_SELECT } },
  });
  return entry ? { boardGame: entry.boardGame, completeness: null } : null;
}

export async function loadEventLoanNotice(
  target: EventLoanTarget,
  direction: EventLoanDirection,
): Promise<EventLoanNotice> {
  const loaded = await loadTarget(target);
  if (!loaded) throw new UserFacingError("Exemplar wurde nicht gefunden.");
  const { boardGame, completeness } = loaded;
  const needsApp =
    direction === "issue" &&
    boardGame.traits.includes(BoardGameTrait.DIGITAL_HYBRID);
  const appText = needsApp
    ? await prisma.boardGameTraitText.findUnique({
        where: { trait: BoardGameTrait.DIGITAL_HYBRID },
        select: { loanMessage: true },
      })
    : null;
  return {
    title: boardGame.title,
    appRequired: needsApp ? { message: appText?.loanMessage ?? null } : null,
    completeness,
  };
}
