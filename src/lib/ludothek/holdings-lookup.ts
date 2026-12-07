import { eanWhere } from "@/lib/ludothek/board-game-eans";
import {
  GameInventoryStatus,
  StorageUnitKind,
  type BoardGame,
  type GameCopy,
  type GameHolding,
  type StorageUnit,
} from "@prisma/client";
import { prisma } from "@/lib/utils/prisma";
import {
  UNSORTIERT_CODE,
  isCurrentUnitCode,
  parseScannedCode,
} from "@/lib/inventory/codes";
import { findUnitIdByCode } from "@/lib/ludothek/unit-code-lookup";
import { HoldingConflictError } from "@/lib/ludothek/errors";
import { MAX_UNIT_CHAIN_DEPTH } from "@/lib/ludothek/unit-chain";

export { walkUnitChain, type UnitChainNode } from "@/lib/ludothek/unit-chain";

import type { DbClient } from "@/lib/utils/prisma";

type Tx = DbClient;

/**
 * "ausgeliehen" hat seit dem Vereinsmitglied/Meeple-Split (#333) zwei
 * Unterfälle: **verfügbar** (das haltende Vereinsmitglied hat ein
 * Portal-Konto — `Member.meepleId` verweist auf ein `Meeple` mit
 * `neonAuthUserId`, ist also über den Scan-Flow selbst erreichbar) vs.
 * **nicht verfügbar** (kein erreichbares Portal-Konto — eine rein extern
 * geführte Person, ein Systemkonto ohne Login, oder das Sammelkonto
 * "Anonymer Meeple"). Bewusste Verschärfung gegenüber der Plan-Formulierung
 * "Member.meepleId !== null": das Sammelkonto HAT ein verknüpftes Meeple,
 * aber ohne Login (`neonAuthUserId: null`) ist es nicht wirklich erreichbar —
 * daher zählt zusätzlich, ob dieses Meeple ein Login hat.
 */
export type GameZustand =
  | "frei"
  | "ausgeliehen-verfuegbar"
  | "ausgeliehen-nicht-verfuegbar"
  | "wartung"
  /** Offener Klärungsfall nach einer Ablehnung (#856). */
  | "ungeklaert"
  | "nicht-erfasst"
  /** Privatbesitz-Pseudo-Zustand (#255-Folge) — nie von
   * `zustandFromHoldingAndUnit()` zurückgegeben, nur von
   * `buildPrivateLudothekGames()` gesetzt. */
  | "privat";

export type StorageUnitLite = {
  id: string;
  keeperMeepleId: string | null;
};

/**
 * `unitById` for `walkUnitChain()` plus a `keeperMeepleId → displayName`
 * lookup, built from the same `storageUnit.findMany()` result — every bulk
 * Ludothek view (admin-bestand, Ludothek-Browser) needs both maps to resolve
 * a copy's Standort-Kette, so this is the one place that builds them instead
 * of each caller repeating the keeper query.
 */
export async function buildUnitAndKeeperMaps<T extends StorageUnitLite>(
  units: T[],
) {
  const unitById = new Map(units.map((u) => [u.id, u]));
  const keeperIds = [
    ...new Set(
      units
        .map((u) => u.keeperMeepleId)
        .filter((id): id is string => id !== null),
    ),
  ];
  const keepers = keeperIds.length
    ? await prisma.meeple.findMany({
        where: { id: { in: keeperIds } },
        select: {
          id: true,
          displayName: true,
          profilePictureUrl: true,
          profilePictureVisibility: true,
        },
      })
    : [];
  const keeperNameById = new Map(keepers.map((k) => [k.id, k.displayName]));
  // (#412) Profilbild des Keepers, für MeepleAvatar in der Standort-Kette.
  const keeperProfileById = new Map(
    keepers.map((k) => [
      k.id,
      {
        profilePictureUrl: k.profilePictureUrl,
        profilePictureVisibility: k.profilePictureVisibility,
      },
    ]),
  );

  return { unitById, keeperNameById, keeperProfileById };
}

/** The one place that decides the display order: person/event first (the
 * pickup orientation point), then the storage units (see #121). */
export function formatLocationChain({
  responsibleName,
  unitChain,
}: {
  responsibleName: string | null;
  unitChain: string;
}) {
  if (!responsibleName) return unitChain;
  return unitChain
    ? `bei ${responsibleName} → ${unitChain}`
    : `bei ${responsibleName}`;
}

/** A physical copy together with its title — what a scan actually resolves to. */
export type ScannedGameCopy = GameCopy & { boardGame: BoardGame };

/** The unit for games whose physical location has never been recorded (see CONTEXT.md). */
export async function ensureUnsortiertUnit(tx: Tx = prisma) {
  return tx.storageUnit.upsert({
    where: { code: UNSORTIERT_CODE },
    update: {},
    create: {
      code: UNSORTIERT_CODE,
      kind: StorageUnitKind.BOX,
      label: "Unsortiert",
    },
  });
}

export type ResolvedScan =
  | { kind: "games"; games: ScannedGameCopy[] }
  | { kind: "unit"; unit: StorageUnit; contents: ScannedGameCopy[] }
  | { kind: "meeple"; meeple: { id: string; displayName: string } }
  /** `unitCode`: ein Einheiten-Etikett, dessen Einheit nicht angelegt ist —
   * damit die Anzeige nicht „Nicht im Bestand" sagt, als wäre es ein Spiel. */
  | { kind: "unknown"; raw: string; unitCode?: string };

export async function resolveScannedCode(raw: string): Promise<ResolvedScan> {
  const parsed = parseScannedCode(raw);

  if (parsed.kind === "meeple") {
    const meeple = await prisma.meeple.findUnique({
      where: { id: parsed.value },
      select: { id: true, displayName: true },
    });
    if (!meeple) {
      return { kind: "unknown", raw };
    }
    return { kind: "meeple", meeple };
  }

  if (parsed.kind === "unit" || parsed.kind === "unit-id") {
    // Umlagerungs-Link (#1101) nennt die Einheit direkt per Id.
    const unitId =
      parsed.kind === "unit-id"
        ? parsed.unitId
        : await findUnitIdByCode(parsed.value);
    const unit = unitId
      ? await prisma.storageUnit.findUnique({ where: { id: unitId } })
      : null;
    if (!unit) {
      // Alte Präfixe legen keine Einheit mehr an (#1120).
      return parsed.kind === "unit" && isCurrentUnitCode(parsed.value)
        ? { kind: "unknown", raw, unitCode: parsed.value }
        : { kind: "unknown", raw };
    }
    const contents = await prisma.gameCopy.findMany({
      where: { holdings: { some: { unitId: unit.id, endedAt: null } } },
      include: { boardGame: true },
    });
    return { kind: "unit", unit, contents };
  }

  if (parsed.kind === "copy") {
    // Exemplar-Etikett (#547): genau ein Exemplar — als Ein-Element-Liste,
    // damit jeder Scan-Flow es wie einen eindeutigen EAN-Treffer behandelt
    // (direkt zum Exemplar, keine Auswahl).
    const copy = await prisma.gameCopy.findFirst({
      where: {
        inventoryNumber: parsed.inventoryNumber,
        status: { not: GameInventoryStatus.DEINVENTARISED },
      },
      include: { boardGame: true },
    });
    return copy ? { kind: "games", games: [copy] } : { kind: "unknown", raw };
  }

  if (parsed.kind === "ean") {
    // The EAN identifies the title, not the individual copy (ADR 0001/0008) —
    // a scan can resolve to several copies of the same title.
    const copies = await prisma.gameCopy.findMany({
      where: {
        boardGame: eanWhere(parsed.value),
        status: { not: GameInventoryStatus.DEINVENTARISED },
      },
      include: { boardGame: true },
    });
    if (copies.length === 0) {
      return { kind: "unknown", raw };
    }
    return { kind: "games", games: copies };
  }

  return { kind: "unknown", raw };
}

/** Walks Exemplar → Karton → Regal → Meeple, stopping at the first keeper
 * found. NB: the returned id is a `Member` id when a person holds the copy
 * directly, but a `Meeple` id when a unit's keeper is returned — callers that
 * need one specific kind should resolve it themselves instead of using this. */
export async function getResponsibleMeeple(
  copy: Pick<GameCopy, "id">,
): Promise<string | null> {
  const holding = await prisma.gameHolding.findFirst({
    where: { gameCopyId: copy.id, endedAt: null },
  });
  if (!holding) return null;
  if (holding.vereinsmitgliedId) return holding.vereinsmitgliedId;
  if (!holding.unitId) return null;

  let unitId: string | null = holding.unitId;
  for (let depth = 0; unitId && depth < MAX_UNIT_CHAIN_DEPTH; depth++) {
    const unit: StorageUnit | null = await prisma.storageUnit.findUnique({
      where: { id: unitId },
    });
    if (!unit) return null;
    if (unit.keeperMeepleId) return unit.keeperMeepleId;
    unitId = unit.parentUnitId;
  }

  return null;
}

/** Whether the `Member` behind a holding has a reachable portal account —
 * shared by `zustandFromHoldingAndUnit()` and every caller that resolves this
 * itself, so the "verfügbar" rule lives in exactly one place. */
export function isVerfuegbarerVereinsmitglied(
  member: { meeple: { neonAuthUserId: string | null } | null } | null,
): boolean {
  return Boolean(member?.meeple?.neonAuthUserId);
}

/** Pure so bulk views (e.g. admin-bestand) can reuse it without a query per game. */
export function zustandFromHoldingAndUnit(
  holding: Pick<GameHolding, "vereinsmitgliedId">,
  unit: Pick<StorageUnit, "code"> | null,
  gameStatus: GameInventoryStatus,
  vereinsmitglied?: {
    meeple: { neonAuthUserId: string | null } | null;
  } | null,
  hasOpenDispute = false,
): GameZustand {
  if (hasOpenDispute) return "ungeklaert";
  if (holding.vereinsmitgliedId) {
    return isVerfuegbarerVereinsmitglied(vereinsmitglied ?? null)
      ? "ausgeliehen-verfuegbar"
      : "ausgeliehen-nicht-verfuegbar";
  }
  if (unit?.code === UNSORTIERT_CODE) return "nicht-erfasst";
  if (gameStatus === GameInventoryStatus.MAINTENANCE) return "wartung";
  return "frei";
}

export async function getGameZustand(
  copy: Pick<GameCopy, "id" | "status">,
): Promise<GameZustand> {
  const holding = await prisma.gameHolding.findFirst({
    where: { gameCopyId: copy.id, endedAt: null },
    include: {
      unit: true,
      vereinsmitglied: {
        include: { meeple: { select: { neonAuthUserId: true } } },
      },
    },
  });

  if (!holding) {
    throw new HoldingConflictError(
      `Exemplar ${copy.id} hat keinen offenen Aufenthalt — das darf laut Datenmodell nicht vorkommen.`,
    );
  }
  const dispute = await prisma.gameHoldingDispute.findFirst({
    where: { gameCopyId: copy.id, resolvedAt: null },
    select: { id: true },
  });
  return zustandFromHoldingAndUnit(
    holding,
    holding.unit,
    copy.status,
    holding.vereinsmitglied,
    Boolean(dispute),
  );
}
