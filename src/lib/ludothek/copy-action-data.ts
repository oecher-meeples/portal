"use server";

import { getCurrentUser } from "@/lib/auth/server";
import { hasPermissionInCurrentView } from "@/lib/auth/session";
import { findActionActor } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import { loadCopyEventStates } from "@/lib/events/copy-event-state";
import { buildLudothekGames } from "@/lib/ludothek/query";
import { toGameCopyAcquisition } from "@/lib/ludothek/game-copy-acquisition-read";
import { isLoanHolding } from "@/lib/ludothek/holding-settlement";
import type {
  CopyActionContext,
  GameActionsCopy,
} from "@/lib/ludothek/copy-actions";

export type CopyActionData = {
  context: CopyActionContext;
  copies: GameActionsCopy[];
};

const NOTHING: CopyActionData = {
  context: { canBorrow: false, canManageGames: false, canAdmin: false },
  copies: [],
};

/**
 * Der eine Datenaufbau für jedes ⋮-Menü und die Quick-Actions (#849): die
 * Aufrufer übergeben nur Exemplar-Ids, Rechte und Zustand bestimmt der
 * Server für die aktuelle Session. Wert und „Erhalten am" verlassen den
 * Server nur mit `games:manage` (#615).
 */
export async function loadCopyActionData(
  gameCopyIds: string[],
): Promise<CopyActionData> {
  const user = await getCurrentUser();
  if (!user) return NOTHING;
  const [actor, canManageGames, canAdmin] = await Promise.all([
    findActionActor("ludothek:borrow"),
    hasPermissionInCurrentView(user.id, "games:manage"),
    hasPermissionInCurrentView(user.id, "admin:access"),
  ]);
  const context = { canBorrow: actor !== null, canManageGames, canAdmin };
  const eventByCopyId = await loadCopyEventStates(gameCopyIds, {
    canManageGames,
  });
  if (!context.canBorrow && !canManageGames && eventByCopyId.size === 0) {
    return NOTHING;
  }

  const where = { id: { in: gameCopyIds } };
  const [games, rows] = await Promise.all([
    buildLudothekGames({ where, seesRealNames: canManageGames }),
    prisma.gameCopy.findMany({
      where,
      select: {
        id: true,
        needsCompletenessCheck: true,
        valueCents: true,
        acquiredOn: true,
        holdings: {
          where: { endedAt: null },
          take: 1,
          select: {
            origin: true,
            confirmedAt: true,
            vereinsmitgliedId: true,
            vereinsmitglied: { select: { meepleId: true } },
          },
        },
      },
    }),
  ]);
  const rowById = new Map(rows.map((row) => [row.id, row]));

  return {
    context,
    copies: games.flatMap((game) => {
      const row = rowById.get(game.id);
      if (!row) return [];
      const holding = row.holdings[0];
      const atPerson = Boolean(holding?.vereinsmitgliedId);
      const acquisition = canManageGames
        ? toGameCopyAcquisition(row)
        : { valueCents: null, acquiredOn: null };
      return [
        {
          id: game.id,
          zustand: game.zustand,
          locationChain: game.locationChain,
          condition: game.condition,
          ruleBookLanguages: game.ruleBookLanguages,
          inventoryNumber: game.inventoryNumber,
          versionId: game.versionId ?? null,
          displayLanguage: game.displayLanguage ?? null,
          ...acquisition,
          isMine:
            actor !== null &&
            holding?.vereinsmitglied?.meepleId === actor.meeple.id,
          isUnconfirmed: atPerson && holding.confirmedAt === null,
          isPassOnly: atPerson && !isLoanHolding(holding),
          needsCheck: row.needsCompletenessCheck,
          event: eventByCopyId.get(game.id) ?? null,
        },
      ];
    }),
  };
}
