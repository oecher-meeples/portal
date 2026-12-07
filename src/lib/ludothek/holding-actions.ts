"use server";

import { revalidatePath } from "next/cache";
import {
  findActionActor,
  requireActionPermission,
} from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import { holderName } from "@/lib/ludothek/holder-name";
import { getCurrentUser } from "@/lib/auth/server";
import { hasPermissionInCurrentView } from "@/lib/auth/session";
import { getMembershipState } from "@/lib/members/membership-state";
import {
  borrowGame,
  confirmHolding,
  confirmHoldingAsGamesManager,
  handOverGame,
  moveStorageUnit,
  resolveScannedCode,
  returnGame,
  type ResolvedScan,
} from "@/lib/ludothek/holdings";
import type { HandoverMode } from "@/lib/ludothek/handover-mode";
import { ANONYMER_MEEPLE_NAME } from "@/lib/ludothek/anonymer-meeple";
import {
  requireActingMeeple,
  requireMemberForMeeple,
  requireOwnMember,
  toResultAndRevalidate,
} from "@/lib/ludothek/holding-actions-shared";
import { toResult } from "@/lib/utils/action-result";

export async function scanResolveCode(raw: string): Promise<ResolvedScan> {
  await requireActionPermission("ludothek:borrow");
  try {
    return await resolveScannedCode(raw);
  } catch {
    return { kind: "unknown", raw };
  }
}

/** Ausleihen — der Scannende bucht immer auf das eigene Vereinsmitglied aus. */
export async function scanBorrowGame(gameCopyId: string) {
  const { meeple, member } = await requireActingMeeple();

  return toResultAndRevalidate(() => {
    const own = requireOwnMember(member);
    return borrowGame({
      gameCopyId,
      vereinsmitgliedId: own.id,
      recordedByMeepleId: meeple.id,
      isSelf: true,
    });
  });
}

/** Die abgebende Person trägt die Weitergabe ein, als Ausleihe der
 * empfangenden Person oder nur zur Weitergabe (#852). Bleibt unbestätigt,
 * außer das Ziel kam per persönlichem QR-Code der Person selbst (#465,
 * `viaTargetQrScan`) oder der Spielewart bucht. */
export async function scanGiveToMeeple(
  gameCopyId: string,
  toMeepleId: string,
  mode: HandoverMode,
  viaTargetQrScan = false,
) {
  const { meeple } = await requireActingMeeple();

  return toResultAndRevalidate(async () => {
    const toMember = await requireMemberForMeeple(toMeepleId);
    const booking = {
      gameCopyId,
      toVereinsmitgliedId: toMember.id,
      recordedByMeepleId: meeple.id,
      viaTargetQrScan,
    };
    return mode === "loan"
      ? handOverGame({ ...booking, isSelf: false })
      : returnGame(booking);
  });
}

export async function scanConfirmHolding(holdingId: string) {
  const { member } = await requireActingMeeple();

  return toResultAndRevalidate(() => {
    const own = requireOwnMember(member);
    return confirmHolding({ holdingId, confirmingVereinsmitgliedId: own.id });
  });
}

/** "Der Spielewart ist von dieser Regel ausgenommen" (#290) — bestätigt eine
 * fremde offene Übergabe direkt, ohne die empfangende Person. Dashboard,
 * Genutzt von der Antrags-Queue auf `/admin/bestand/unbestaetigt`. */
export async function confirmHoldingForGamesManager(holdingId: string) {
  const user = (await findActionActor("games:manage"))?.user;
  if (!user) return { error: "Keine Berechtigung." };

  return toResultAndRevalidate(() => confirmHoldingAsGamesManager(holdingId));
}

export type ScannedGameContext = {
  game: {
    id: string;
    title: string;
    status: string;
    /** Inventarnummer des Exemplars (#270, ganzzahlig seit #543). */
    inventoryNumber: number | null;
  };
  holding: {
    id: string;
    confirmedAt: string | null;
    origin: string;
    unitId: string | null;
    unitCode: string | null;
    unitLabel: string | null;
    vereinsmitgliedId: string | null;
    vereinsmitgliedName: string | null;
    /** Ob das haltende Vereinsmitglied ein Portal-Konto mit Login hat (#333). */
    verfuegbar: boolean;
  } | null;
  isSelf: boolean;
};

/** Enriches a resolved copy with its current holding, for the scan view's action menu. */
export async function scanGetGameContext(
  gameCopyId: string,
): Promise<ScannedGameContext | null> {
  const { member } = await requireActingMeeple();
  const user = await getCurrentUser();
  const seesRealNames = user
    ? await hasPermissionInCurrentView(user.id, "games:manage")
    : false;

  const [copy, holding] = await Promise.all([
    prisma.gameCopy.findUnique({
      where: { id: gameCopyId },
      select: {
        id: true,
        status: true,
        inventoryNumber: true,
        boardGame: { select: { title: true } },
      },
    }),
    prisma.gameHolding.findFirst({
      where: { gameCopyId, endedAt: null },
      include: {
        unit: true,
        vereinsmitglied: {
          include: {
            meeple: { select: { displayName: true, neonAuthUserId: true } },
          },
        },
      },
    }),
  ]);

  if (!copy) return null;

  return {
    game: {
      id: copy.id,
      title: copy.boardGame.title,
      status: copy.status,
      inventoryNumber: copy.inventoryNumber,
    },
    holding: holding
      ? {
          id: holding.id,
          confirmedAt: holding.confirmedAt?.toISOString() ?? null,
          origin: holding.origin,
          unitId: holding.unitId,
          unitCode: holding.unit?.code ?? null,
          unitLabel: holding.unit?.label ?? null,
          vereinsmitgliedId: holding.vereinsmitgliedId,
          vereinsmitgliedName: holding.vereinsmitglied
            ? holderName(holding.vereinsmitglied, seesRealNames)
            : null,
          verfuegbar: Boolean(holding.vereinsmitglied?.meeple?.neonAuthUserId),
        }
      : null,
    isSelf: holding?.vereinsmitgliedId === member?.id,
  };
}

/** Target list for the "Weitergeben"-Picker — Meeples
 * mit Portal-Konto. Das Sammelkonto "Anonymer Meeple" ist bewusst ausgeschlossen:
 * dorthin führt ausschließlich `scanHandOverToExternal()` (#333b), nicht diese
 * generische Auswahl. */
/** Target list for handover/return-to-person pickers — excludes an
 * "ausgetreten" Meeple (#405, #537): they are never a target
 * (`requireMemberForMeeple()` rejects them). "Gekündigt" (notice given, not
 * yet effective) may still receive. */
export async function scanListMeeples() {
  await requireActingMeeple();
  const meeples = await prisma.meeple.findMany({
    where: {
      anonymizedAt: null,
      displayName: { not: ANONYMER_MEEPLE_NAME },
    },
    orderBy: { displayName: "asc" },
    select: {
      id: true,
      displayName: true,
      member: {
        select: {
          resignedAt: true,
          membershipEndsAt: true,
          meepleId: true,
        },
      },
    },
  });

  return meeples
    .filter(
      ({ member }) =>
        // The `where` above already guarantees anonymizedAt: null here.
        !member ||
        getMembershipState({ ...member, anonymizedAt: null }) !== "ausgetreten",
    )
    .map(({ id, displayName }) => ({ id, displayName }));
}

/** Target list for the Umlagern mini-dialog (#121/#122) — active units only. */
export async function scanListUnits() {
  await requireActingMeeple();
  const units = await prisma.storageUnit.findMany({
    where: { retiredAt: null },
    orderBy: { label: "asc" },
    select: {
      id: true,
      code: true,
      label: true,
      parentUnitId: true,
      locked: true,
      acceptsGames: true,
      codeAliases: { select: { code: true } },
    },
  });
  // Pfad (#1121) und alte Codes (#1120) für die Vorschläge der Felder.
  // Event-Einheiten bleiben Ziel für Spiele (Event-Einlagerung, #539).
  return units.map(({ codeAliases, ...unit }) => ({
    ...unit,
    retired: false,
    aliases: codeAliases.map((alias) => alias.code),
  }));
}

export async function scanEinlagernUnit(
  unitId: string,
  target: {
    keeperMeepleId?: string | null;
    locationNote?: string | null;
    parentUnitId?: string | null;
  },
) {
  const { meeple } = await requireActingMeeple();

  const result = await toResult(() =>
    moveStorageUnit({ unitId, recordedByMeepleId: meeple.id, ...target }),
  );
  if ("success" in result) {
    revalidatePath("/ludothek");
    revalidatePath("/admin/bestand");
  }
  return result;
}
