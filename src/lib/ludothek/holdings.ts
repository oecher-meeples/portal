import {
  GameInventoryStatus,
  HoldingOrigin,
  type GameHolding,
} from "@prisma/client";
import { prisma } from "@/lib/utils/prisma";
import { requireNoOpenDispute } from "@/lib/ludothek/holding-disputes";
import {
  confirmAndCount,
  confirmationFor,
  countLoanOnce,
  endHolding,
  isLoanHolding,
  markLoanForCheck,
  requireNoteForAnonymous,
} from "@/lib/ludothek/holding-settlement";
import { applyUnitMove } from "@/lib/ludothek/unit-move";
import { requireUnitAcceptsGames } from "@/lib/ludothek/unit-guards";
import {
  GameDeinventarisedError,
  GameNotFoundError,
  HoldingConflictError,
  UnitNotFoundError,
  UnitRetiredError,
} from "@/lib/ludothek/errors";

import type { DbClient } from "@/lib/utils/prisma";

type Tx = DbClient;

/** Whether a Meeple currently has any open, unconfirmed handover/return
 * waiting on them (#290) — backs the Ludothek "meine Ausleihen"-Filters
 * Hinweis-Banner, das auf das Dashboard zurückverweist, wo die eigentliche
 * Bestätigen-Aktion sitzt (dort keine eigene, siehe Issue-Entscheidung). */
export async function hasUnconfirmedHoldingsForMeeple(
  meepleId: string,
): Promise<boolean> {
  const member = await prisma.member.findUnique({
    where: { meepleId },
    select: { id: true },
  });
  if (!member) return false;

  const count = await prisma.gameHolding.count({
    where: {
      vereinsmitgliedId: member.id,
      endedAt: null,
      confirmedAt: null,
    },
  });
  return count > 0;
}

export async function requireOpenHolding(tx: Tx, gameCopyId: string) {
  const holding = await tx.gameHolding.findFirst({
    where: { gameCopyId, endedAt: null },
  });
  if (!holding) {
    throw new HoldingConflictError(
      `Exemplar ${gameCopyId} hat keinen offenen Aufenthalt — das darf laut Datenmodell nicht vorkommen.`,
    );
  }
  return holding;
}

async function requireActiveCopy(tx: Tx, gameCopyId: string) {
  const copy = await tx.gameCopy.findUnique({ where: { id: gameCopyId } });
  if (!copy) {
    throw new GameNotFoundError(gameCopyId);
  }
  return copy;
}

async function requireOpenUnit(tx: Tx, unitId: string) {
  const unit = await tx.storageUnit.findUnique({ where: { id: unitId } });
  if (!unit) {
    throw new UnitNotFoundError(unitId);
  }
  if (unit.retiredAt) {
    throw new UnitRetiredError(unitId);
  }
  return unit;
}

export async function closeAndOpen(
  tx: Tx,
  {
    gameCopyId,
    previous,
    target,
    origin,
    recordedByMeepleId,
    confirmedAt,
    note,
  }: {
    gameCopyId: string;
    previous: GameHolding;
    target: { unitId: string } | { vereinsmitgliedId: string };
    origin: HoldingOrigin;
    recordedByMeepleId: string;
    confirmedAt: Date | null;
    note?: string | null;
  },
) {
  // #856: ein ungeklärtes Exemplar wird nicht gebucht.
  await requireNoOpenDispute(tx, gameCopyId);
  if ("vereinsmitgliedId" in target) {
    await requireNoteForAnonymous(tx, target.vereinsmitgliedId, note);
  } else {
    // #1113: „Kann Spiele aufnehmen“ = aus → kein neues Spiel hinein.
    await requireUnitAcceptsGames(tx, target.unitId, previous.unitId);
  }
  const now = new Date();
  await endHolding(tx, previous, recordedByMeepleId, now);

  const created = await tx.gameHolding.create({
    data: {
      gameCopyId,
      ...target,
      origin,
      startedAt: now,
      confirmedAt,
      recordedByMeepleId,
      note: note ?? null,
    },
  });
  const isLoan = isLoanHolding({
    vereinsmitgliedId:
      "vereinsmitgliedId" in target ? target.vereinsmitgliedId : null,
    origin,
  });
  if (isLoan) {
    // #852: jede Ausleihe, auch von Person zu Person, markiert sofort zur
    // Kontrolle; gezählt wird erst, wenn sie bestätigt ist.
    await markLoanForCheck(tx, gameCopyId);
    if (confirmedAt) await countLoanOnce(tx, created);
  }
  return created;
}

export async function borrowGame({
  gameCopyId,
  vereinsmitgliedId,
  recordedByMeepleId,
  isSelf,
  note,
}: {
  gameCopyId: string;
  vereinsmitgliedId: string;
  recordedByMeepleId: string;
  /** True wenn die erfassende und die empfangende Identität dieselbe Person
   * sind (der Regelfall: ein Meeple bucht auf sein eigenes Vereinsmitglied
   * aus) — vom Aufrufer aufgelöst, siehe `confirmationFor()`. */
  isSelf: boolean;
  note?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const copy = await requireActiveCopy(tx, gameCopyId);
    if (copy.status === GameInventoryStatus.DEINVENTARISED) {
      throw new GameDeinventarisedError(gameCopyId);
    }

    const previous = await requireOpenHolding(tx, gameCopyId);
    if (!previous.unitId) {
      throw new HoldingConflictError(
        "Nur ein Spiel in einer Aufbewahrungseinheit kann ausgeliehen werden — dieses liegt bereits bei einer Person.",
      );
    }

    return closeAndOpen(tx, {
      gameCopyId,
      previous,
      target: { vereinsmitgliedId },
      origin: HoldingOrigin.LOAN,
      recordedByMeepleId,
      confirmedAt: await confirmationFor(tx, recordedByMeepleId, isSelf),
      note,
    });
  });
}

export async function handOverGame({
  gameCopyId,
  toVereinsmitgliedId,
  recordedByMeepleId,
  isSelf,
  viaTargetQrScan,
  note,
}: {
  gameCopyId: string;
  toVereinsmitgliedId: string;
  recordedByMeepleId: string;
  isSelf: boolean;
  /** #465: Ziel wurde über den persönlichen QR-Code der empfangenden
   * Person aufgelöst — löst dieselbe Sofort-Bestätigung wie `isSelf` aus. */
  viaTargetQrScan?: boolean;
  note?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const previous = await requireOpenHolding(tx, gameCopyId);
    if (!previous.vereinsmitgliedId) {
      throw new HoldingConflictError(
        "Weitergeben kann nur, wer das Spiel gerade selbst bei sich hat — es liegt aktuell in einer Einheit.",
      );
    }

    return closeAndOpen(tx, {
      gameCopyId,
      previous,
      target: { vereinsmitgliedId: toVereinsmitgliedId },
      origin: HoldingOrigin.HANDOVER,
      recordedByMeepleId,
      confirmedAt: await confirmationFor(
        tx,
        recordedByMeepleId,
        isSelf,
        viaTargetQrScan,
      ),
      note,
    });
  });
}

export async function returnGame({
  gameCopyId,
  toUnitId,
  toVereinsmitgliedId,
  recordedByMeepleId,
  viaTargetQrScan = false,
  isSelf = false,
  note,
}: {
  gameCopyId: string;
  recordedByMeepleId: string;
  /** Die erfassende Person nimmt selbst an → sofort bestätigt (#852). */
  isSelf?: boolean;
  /** #465: Ziel wurde über den persönlichen QR-Code der annehmenden Person
   * aufgelöst — die Rückgabe gilt dann sofort als bestätigt, ohne dass die
   * Person sie selbst noch einlagern/bestätigen muss. Nur relevant für
   * `toVereinsmitgliedId`, ignoriert bei `toUnitId` (dort ist "liegt in der
   * Einheit" ohnehin schon die Bestätigung). */
  viaTargetQrScan?: boolean;
  note?: string | null;
} & (
  | { toUnitId: string; toVereinsmitgliedId?: never }
  | { toVereinsmitgliedId: string; toUnitId?: never }
)) {
  return prisma.$transaction(async (tx) => {
    const previous = await requireOpenHolding(tx, gameCopyId);
    if (!previous.vereinsmitgliedId) {
      throw new HoldingConflictError(
        "Zurückgeben kann nur, was gerade bei einer Person liegt — dieses Spiel liegt bereits in einer Einheit.",
      );
    }

    if (toUnitId) {
      await requireOpenUnit(tx, toUnitId);
      return closeAndOpen(tx, {
        gameCopyId,
        previous,
        target: { unitId: toUnitId },
        origin: HoldingOrigin.RETURN,
        recordedByMeepleId,
        // Being in a unit is itself the confirmation — see CONTEXT.md "Rückgabe".
        confirmedAt: new Date(),
        note,
      });
    }

    return closeAndOpen(tx, {
      gameCopyId,
      previous,
      target: { vereinsmitgliedId: toVereinsmitgliedId! },
      origin: HoldingOrigin.RETURN,
      recordedByMeepleId,
      // Bestätigt den Erhalt, nicht den Abschluss der Rückgabe (der ist erst
      // das Einlagern): selbst angenommen, per QR oder vom Spielewart sofort.
      confirmedAt: await confirmationFor(
        tx,
        recordedByMeepleId,
        isSelf,
        viaTargetQrScan,
      ),
      note,
    });
  });
}

export async function relocateGame({
  gameCopyId,
  toUnitId,
  recordedByMeepleId,
  note,
}: {
  gameCopyId: string;
  toUnitId: string;
  recordedByMeepleId: string;
  note?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const previous = await requireOpenHolding(tx, gameCopyId);
    if (!previous.unitId) {
      throw new HoldingConflictError(
        "Umlagern gilt nur für Spiele, die bereits in einer Einheit liegen — dieses ist ausgeliehen.",
      );
    }

    await requireOpenUnit(tx, toUnitId);

    return closeAndOpen(tx, {
      gameCopyId,
      previous,
      target: { unitId: toUnitId },
      origin: HoldingOrigin.RELOCATION,
      recordedByMeepleId,
      // Relocating never creates a stage on the person who moved it.
      confirmedAt: new Date(),
      note,
    });
  });
}

/** Shared by `confirmHolding()` (identity-checked, the receiving person
 * themselves) and `confirmHoldingAsGamesManager()` (permission-checked,
 * #290) — the actual state change and its guards are identical, only who's
 * allowed to trigger it differs. Gilt für Ausleihen und für „Zur Weitergabe"
 * (#852): bestätigt wird der Erhalt. */
async function applyHoldingConfirmation(holding: GameHolding) {
  if (holding.endedAt) {
    throw new HoldingConflictError("Dieser Aufenthalt ist nicht mehr offen.");
  }
  if (holding.confirmedAt) {
    return holding;
  }
  return prisma.$transaction((tx) => confirmAndCount(tx, holding));
}

export async function confirmHolding({
  holdingId,
  confirmingVereinsmitgliedId,
}: {
  holdingId: string;
  confirmingVereinsmitgliedId: string;
}) {
  const holding = await prisma.gameHolding.findUnique({
    where: { id: holdingId },
  });
  if (!holding || holding.endedAt) {
    throw new HoldingConflictError("Dieser Aufenthalt ist nicht mehr offen.");
  }
  if (holding.vereinsmitgliedId !== confirmingVereinsmitgliedId) {
    throw new HoldingConflictError(
      "Nur die empfangende Person kann diesen Aufenthalt bestätigen.",
    );
  }
  return applyHoldingConfirmation(holding);
}

/**
 * "Der Spielewart ist von dieser Regel ausgenommen" (#290, analog #274) —
 * bestätigt eine fremde, bereits offene Übergabe direkt, ohne dass die
 * empfangende Person selbst tätig werden muss. Permission-Check (`games:manage`)
 * ist Sache des Aufrufers (`holding-actions.ts`), diese Funktion selbst kennt
 * keine Berechtigungen (siehe `confirmationFor()` oben für dieselbe
 * Aufgabenteilung).
 */
export async function confirmHoldingAsGamesManager(holdingId: string) {
  const holding = await prisma.gameHolding.findUnique({
    where: { id: holdingId },
  });
  if (!holding) {
    throw new HoldingConflictError("Dieser Aufenthalt ist nicht mehr offen.");
  }
  return applyHoldingConfirmation(holding);
}

export async function moveStorageUnit({
  unitId,
  recordedByMeepleId,
  keeperMeepleId,
  parentUnitId,
  locationNote,
}: {
  unitId: string;
  recordedByMeepleId: string;
  keeperMeepleId?: string | null;
  parentUnitId?: string | null;
  locationNote?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    await requireOpenUnit(tx, unitId);
    return applyUnitMove(tx, unitId, {
      recordedByMeepleId,
      keeperMeepleId,
      parentUnitId,
      locationNote,
    });
  });
}

export { isLoanHolding };

export { ensureEventUnit } from "@/lib/ludothek/event-unit-lifecycle";

export {
  ensureUnsortiertUnit,
  formatLocationChain,
  getGameZustand,
  getResponsibleMeeple,
  isVerfuegbarerVereinsmitglied,
  resolveScannedCode,
  walkUnitChain,
  zustandFromHoldingAndUnit,
  type GameZustand,
  type ResolvedScan,
  type UnitChainNode,
} from "@/lib/ludothek/holdings-lookup";

export {
  GameDeinventarisedError,
  GameNotFoundError,
  HoldingConflictError,
  UnitNotFoundError,
  UnitRetiredError,
};
