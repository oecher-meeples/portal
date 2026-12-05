import { prisma } from "@/lib/utils/prisma";
import { loadEventMoveTargets } from "@/lib/ludothek/unit-tree-move";
import { hasPermission } from "@/lib/auth/permissions";
import { resolveUnitKeeper, unitChainLabel } from "@/lib/ludothek/unit-chain";
import { requireMember } from "@/lib/auth/session";
import { getMembershipState } from "@/lib/members/meeples";
import {
  parseShortId,
  unitCodeFromShortId,
  unitKindFromShortId,
} from "@/lib/short-id/short-id";
import { firstString } from "@/lib/utils/search-params";
import type { ScannedUnitPrefill } from "@/components/feature/admin-einheiten/create-storage-unit-dialog";
import {
  AdminEinheitenView,
  type ResignedHolderRow,
  type StorageUnitRow,
} from "@/components/feature/admin-einheiten/admin-einheiten-view";

/** `?neu=box-0001` (#549): Ziel des Short-ID-Routers für ein gescanntes,
 * noch unbekanntes Einheiten-Etikett — nur für Admins wirksam, und nur,
 * solange der Code tatsächlich noch frei ist. */
function scannedUnitPrefill(
  neu: string | undefined,
  existingCodes: Set<string>,
): ScannedUnitPrefill | undefined {
  const shortId = parseShortId(neu ?? "");
  if (shortId?.kind !== "box" && shortId?.kind !== "shelf") return undefined;
  const code = unitCodeFromShortId(shortId);
  if (existingCodes.has(code)) return undefined;
  return { kind: unitKindFromShortId(shortId) as "BOX" | "SHELF", code };
}

export default async function AdminEinheitenPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // #522: offen für jedes aktive Mitglied (Self-Claim einer Einheit),
  // Verwaltung nur mit games:manage — requireMember setzt den
  // Mitgliedsstatus durch, den der frühere Eigen-Guard ausließ.
  const { user, meeple: currentMeeple } = await requireMember();
  const isAdmin = await hasPermission(user.id, "games:manage");

  const [allUnits, gameCounts, meeples] = await Promise.all([
    prisma.storageUnit.findMany({
      orderBy: { code: "asc" },
      include: { keeper: { select: { displayName: true } } },
    }),
    prisma.gameHolding.groupBy({
      by: ["unitId"],
      where: { endedAt: null, unitId: { not: null } },
      _count: { _all: true },
    }),
    prisma.meeple.findMany({
      include: {
        member: {
          select: { id: true, resignedAt: true, membershipEndsAt: true },
        },
      },
    }),
  ]);

  // EVENT-Units sind system-verwaltet (lazy per `ensureEventUnit()`, #273) und
  // gehören nicht in die manuelle Karton/Regal-Verwaltung hier — als
  // übergeordnete Einheit zählen sie in der Kette aber mit.
  const units = allUnits.filter((unit) => unit.kind !== "EVENT");
  const unitById = new Map(allUnits.map((u) => [u.id, u]));
  const gameCountByUnitId = new Map(
    gameCounts.map((row) => [row.unitId!, row._count._all]),
  );

  function membershipStateOf(meeple: (typeof meeples)[number]) {
    return getMembershipState({
      meepleId: meeple.id,
      resignedAt: meeple.member?.resignedAt ?? null,
      membershipEndsAt: meeple.member?.membershipEndsAt ?? null,
      anonymizedAt: meeple.anonymizedAt,
    });
  }

  const resignedMeeples = meeples.filter(
    (m) => membershipStateOf(m) === "ausgetreten",
  );

  const [openHoldingsAll, unitsWithKeeper] = await Promise.all([
    prisma.gameHolding.groupBy({
      by: ["vereinsmitgliedId"],
      where: { endedAt: null, vereinsmitgliedId: { not: null } },
      _count: { _all: true },
    }),
    prisma.storageUnit.groupBy({
      by: ["keeperMeepleId"],
      where: { retiredAt: null, keeperMeepleId: { not: null } },
      _count: { _all: true },
    }),
  ]);

  const resignedHolders: ResignedHolderRow[] = resignedMeeples
    .map((meeple) => {
      const gameCount = meeple.member
        ? (openHoldingsAll.find(
            (r) => r.vereinsmitgliedId === meeple.member!.id,
          )?._count._all ?? 0)
        : 0;
      const unitCount =
        unitsWithKeeper.find((r) => r.keeperMeepleId === meeple.id)?._count
          ._all ?? 0;
      return { meepleName: meeple.displayName, gameCount, unitCount };
    })
    .filter((holder) => holder.gameCount > 0 || holder.unitCount > 0);

  const rows: StorageUnitRow[] = units.map((unit) => {
    const keeper = resolveUnitKeeper(unit.id, unitById);
    return {
      id: unit.id,
      code: unit.code,
      // Die Query oben filtert EVENT-Units bereits aus — Prisma engt den
      // Rückgabetyp dadurch nicht automatisch ein (#273).
      kind: unit.kind as "BOX" | "SHELF",
      label: unit.label,
      locationNote: unit.locationNote,
      category: unit.category,
      locationChain: unitChainLabel(unit.id, unitById),
      keeperMeepleId: unit.keeperMeepleId,
      keeperName: keeper?.unit.keeper?.displayName ?? null,
      keeperInheritedFrom: keeper?.inheritedFrom ?? null,
      gameCount: gameCountByUnitId.get(unit.id) ?? 0,
      retired: unit.retiredAt !== null,
    };
  });

  const keeperOptions = meeples
    .filter((m) => membershipStateOf(m) !== "anonymisiert")
    .map((m) => ({ id: m.id, displayName: m.displayName }));

  return (
    <AdminEinheitenView
      units={rows}
      menuContext={{
        eventTargets: await loadEventMoveTargets(),
        moveOptions: units.map((unit) => ({
          id: unit.id,
          code: unit.code,
          label: unit.label,
          parentUnitId: unit.parentUnitId,
          retired: unit.retiredAt !== null,
        })),
        keeperOptions,
        selfMeepleId: currentMeeple.id,
      }}
      resignedHolders={resignedHolders}
      isAdmin={isAdmin}
      scannedUnit={
        isAdmin
          ? scannedUnitPrefill(
              firstString((await searchParams).neu),
              new Set(units.map((unit) => unit.code)),
            )
          : undefined
      }
    />
  );
}
