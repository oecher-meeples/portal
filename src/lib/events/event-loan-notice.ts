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

/** `null`, wenn nichts zu melden ist. Beim Herausgeben zählt allein die
 * Bemerkung der letzten Prüfung (#1052); beim Zurücknehmen auch eine offene
 * Prüfung, ein nicht vollständiges Ergebnis und der Zustandstext. */
function completenessOf(
  copy: CheckedCopy,
  direction: EventLoanDirection,
): EventLoanCompleteness | null {
  const isReturn = direction === "return";
  const checkPending = isReturn && copy.needsCompletenessCheck;
  const check = copy.checks[0];
  const remark = check?.note ?? (isReturn ? copy.condition : null);
  const incomplete =
    isReturn && check !== undefined && check.result !== "COMPLETE";
  if (!checkPending && !incomplete && !remark) return null;
  return {
    checkPending,
    lastCheck: check
      ? {
          resultLabel: GAME_COPY_CHECK_RESULT_LABELS[check.result],
          checkedAt: check.checkedAt,
        }
      : null,
    remark,
  };
}

async function loadTarget(
  target: EventLoanTarget,
  direction: EventLoanDirection,
) {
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
      ? {
          boardGame: copy.boardGame,
          completeness: completenessOf(copy, direction),
        }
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
  const loaded = await loadTarget(target, direction);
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
