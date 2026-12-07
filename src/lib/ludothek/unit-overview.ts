/** Daten der Übersicht aller Aufbewahrungseinheiten (#1041). */
import { prisma } from "@/lib/utils/prisma";
import { getMembershipState } from "@/lib/members/membership-state";
import { resolveUnitKeeper, unitChainLabel } from "@/lib/ludothek/unit-chain";
import type { UnitTreeNode } from "@/lib/ludothek/unit-tree";
import { loadUnitGames } from "@/lib/ludothek/unit-games";

export type UnitOverviewRow = UnitTreeNode & {
  locationNote: string | null;
  keeperMeepleId: string | null;
  /** Label der Einheit, von der der Verwahrer geerbt ist; sonst `null`. */
  keeperInheritedFrom: string | null;
  /** Deinventarisierte Exemplare, die noch darin liegen. */
  deinventorisedCount: number;
};

export type ResignedHolderRow = {
  meepleName: string;
  gameCount: number;
  unitCount: number;
};

export async function loadUnitOverview() {
  const [units, allGames, memberHoldings, meeples] = await Promise.all([
    prisma.storageUnit.findMany({
      orderBy: { code: "asc" },
      include: {
        keeper: { select: { displayName: true } },
        codeAliases: { select: { code: true } },
      },
    }),
    loadUnitGames(),
    prisma.gameHolding.findMany({
      where: { endedAt: null, vereinsmitgliedId: { not: null } },
      select: { vereinsmitgliedId: true },
    }),
    prisma.meeple.findMany({
      include: {
        member: {
          select: { id: true, resignedAt: true, membershipEndsAt: true },
        },
      },
    }),
  ]);

  const unitById = new Map(units.map((unit) => [unit.id, unit]));
  const aliasesById = new Map(
    units.map((unit) => [unit.id, unit.codeAliases.map((a) => a.code)]),
  );
  const games = allGames.filter((game) => !game.deinventorised);
  const textsByUnitId = new Map<string, string[]>();
  for (const game of games) {
    const text = `${game.title} ${game.inventoryNumber ?? ""}`;
    textsByUnitId.set(game.unitId, [
      ...(textsByUnitId.get(game.unitId) ?? []),
      text,
    ]);
  }

  const rows: UnitOverviewRow[] = units.map((unit) => {
    const keeper = resolveUnitKeeper(unit.id, unitById);
    const texts = textsByUnitId.get(unit.id) ?? [];
    return {
      id: unit.id,
      code: unit.code,
      kind: unit.kind,
      label: unit.label,
      parentUnitId: unit.parentUnitId,
      locationNote: unit.locationNote,
      category: unit.category,
      retired: unit.retiredAt !== null,
      locked: unit.locked,
      acceptsGames: unit.acceptsGames,
      keeperMeepleId: unit.keeperMeepleId,
      effectiveKeeperMeepleId: keeper?.unit.keeperMeepleId ?? null,
      keeperName: keeper?.unit.keeper?.displayName ?? null,
      keeperInheritedFrom: keeper?.inheritedFrom ?? null,
      locationChain: unitChainLabel(unit.id, unitById),
      gameCount: texts.length,
      deinventorisedCount: allGames.filter(
        (game) => game.unitId === unit.id && game.deinventorised,
      ).length,
      gameSearchText: texts.join("\n"),
    };
  });

  const withState = meeples.map((meeple) => ({
    meeple,
    state: getMembershipState({
      meepleId: meeple.id,
      resignedAt: meeple.member?.resignedAt ?? null,
      membershipEndsAt: meeple.member?.membershipEndsAt ?? null,
      anonymizedAt: meeple.anonymizedAt,
    }),
  }));

  /** Rückholliste: Ausgetretene, bei denen noch Spiele oder Einheiten sind. */
  const resignedHolders: ResignedHolderRow[] = withState
    .filter(({ state }) => state === "ausgetreten")
    .map(({ meeple }) => ({
      meepleName: meeple.displayName,
      gameCount: memberHoldings.filter(
        (h) => meeple.member && h.vereinsmitgliedId === meeple.member.id,
      ).length,
      unitCount: units.filter(
        (u) => !u.retiredAt && u.keeperMeepleId === meeple.id,
      ).length,
    }))
    .filter((holder) => holder.gameCount > 0 || holder.unitCount > 0);

  return {
    rows,
    games,
    resignedHolders,
    keeperOptions: withState
      .filter(({ state }) => state !== "anonymisiert")
      .map(({ meeple }) => ({
        id: meeple.id,
        displayName: meeple.displayName,
      })),
    moveOptions: rows.map((row) => ({
      id: row.id,
      code: row.code,
      label: row.label,
      parentUnitId: row.parentUnitId,
      retired: row.retired,
      event: row.kind === "EVENT",
      locked: row.locked,
      acceptsGames: row.acceptsGames,
      aliases: aliasesById.get(row.id) ?? [],
    })),
  };
}
