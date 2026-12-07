"use server";

import { revalidatePath } from "next/cache";
import { HoldingOrigin } from "@prisma/client";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import { normalizeUnitCode } from "@/lib/inventory/codes";
import { findUnitIdByCode } from "@/lib/ludothek/unit-code-lookup";
import {
  insertStorageUnit,
  type InsertStorageUnitInput,
} from "@/lib/ludothek/storage-unit-create";
import { closeAndOpen, moveStorageUnit } from "@/lib/ludothek/holdings";
import { applyUnitMove } from "@/lib/ludothek/unit-move";
import { toResult } from "@/lib/utils/action-result";
import {
  moveUnitTreeGames,
  planUnitTreeMove,
} from "@/lib/ludothek/unit-tree-move";

export type CreateStorageUnitInput = Omit<
  InsertStorageUnitInput,
  "keeperMeepleId" | "createdForEventId"
> & {
  /** `"self"` resolves to the acting meeple server-side — callers never need
   * to know their own id (see the Ludothek create-dialog Standort-Feld). */
  keeperMeepleId?: string | "self" | null;
};

export async function createStorageUnit(input: CreateStorageUnitInput) {
  const { meeple: actor } = await requireActionPermission("games:manage");

  const result = await insertStorageUnit({
    ...input,
    keeperMeepleId:
      input.keeperMeepleId === "self"
        ? actor.id
        : (input.keeperMeepleId ?? null),
  });
  if ("error" in result) return result;

  revalidatePath("/admin/einheiten");
  return result;
}

/** Resolves a scanned/typed unit code against active units — the Ludothek
 * create-dialog's Standort-Feld uses this before offering to create a new
 * one (#121/#122). */
export async function findStorageUnitByCode(code: string) {
  await requireActionPermission("games:manage");

  const unitId = await findUnitIdByCode(normalizeUnitCode(code));
  if (!unitId) return null;
  return prisma.storageUnit.findFirst({
    where: { id: unitId, retiredAt: null },
    select: { id: true, label: true, code: true },
  });
}

/** Walks up from `parentId` to check whether `unitId` would become its own ancestor. */
async function wouldCreateCycle(unitId: string, parentId: string) {
  let currentId: string | null = parentId;
  const seen = new Set<string>();

  while (currentId) {
    if (currentId === unitId) return true;
    if (seen.has(currentId)) return false;
    seen.add(currentId);

    const parent: { parentUnitId: string | null } | null =
      await prisma.storageUnit.findUnique({
        where: { id: currentId },
        select: { parentUnitId: true },
      });
    currentId = parent?.parentUnitId ?? null;
  }

  return false;
}

/**
 * Hängt `unitId` unter `parentUnitId` (oder löst die Elternbeziehung, wenn
 * `null`) — von `/admin/einheiten` und, für die Regal-unter-Event-Zuordnung
 * (Stufe 2), von der Event-Ausgabe-Ansicht genutzt (#273). Kein neuer
 * Mechanismus, nur `moveStorageUnit()` mit Zyklen-Prüfung.
 */
export async function setUnitParent(
  unitId: string,
  parentUnitId: string | null,
) {
  const { meeple: actor } = await requireActionPermission("games:manage");

  if (parentUnitId) {
    if (parentUnitId === unitId) {
      return { error: "Eine Einheit kann nicht in sich selbst stehen." };
    }
    if (await wouldCreateCycle(unitId, parentUnitId)) {
      return { error: "Das würde einen Kreis in der Standort-Kette erzeugen." };
    }
  }

  const unit = await prisma.storageUnit.findUnique({ where: { id: unitId } });
  if (!unit) {
    return { error: "Einheit nicht gefunden." };
  }

  await moveStorageUnit({
    unitId,
    recordedByMeepleId: actor.id,
    keeperMeepleId: unit.keeperMeepleId,
    locationNote: unit.locationNote,
    parentUnitId,
  });

  revalidatePath("/admin/einheiten");
  revalidatePath(`/admin/einheiten/${unitId}`);
  return { success: true as const };
}

/**
 * Lagert den Inhalt von `sourceUnitId` — Spiele und direkt darin stehende
 * Einheiten — nach `targetUnitId` um; die Einheit selbst bleibt, wo sie ist
 * (#1031). Alles oder nichts: lässt sich ein Exemplar nicht buchen (z. B.
 * ungeklärt), bleibt der gesamte Inhalt liegen.
 */
export async function moveUnitContents(
  sourceUnitId: string,
  targetUnitId: string,
) {
  const { meeple: actor } = await requireActionPermission("games:manage");

  if (await wouldCreateCycle(sourceUnitId, targetUnitId)) {
    return {
      error:
        "Das Ziel darf nicht die Einheit selbst oder darin enthalten sein.",
    };
  }

  const target = await prisma.storageUnit.findUnique({
    where: { id: targetUnitId },
  });
  if (!target || target.retiredAt) {
    return { error: "Zieleinheit nicht gefunden oder stillgelegt." };
  }

  const result = await toResult(() =>
    prisma.$transaction(
      async (tx) => {
        const holdings = await tx.gameHolding.findMany({
          where: { unitId: sourceUnitId, endedAt: null },
        });
        const childUnits = await tx.storageUnit.findMany({
          where: { parentUnitId: sourceUnitId, retiredAt: null },
        });

        for (const holding of holdings) {
          await closeAndOpen(tx, {
            gameCopyId: holding.gameCopyId,
            previous: holding,
            target: { unitId: targetUnitId },
            origin: HoldingOrigin.RELOCATION,
            recordedByMeepleId: actor.id,
            confirmedAt: new Date(),
          });
        }
        for (const unit of childUnits) {
          await applyUnitMove(tx, unit.id, {
            recordedByMeepleId: actor.id,
            keeperMeepleId: unit.keeperMeepleId,
            locationNote: unit.locationNote,
            parentUnitId: targetUnitId,
          });
        }
        return holdings.length + childUnits.length;
      },
      // Ein volles Regal braucht mehr als die 5 s Standard-Timeout.
      { timeout: 60_000 },
    ),
  );
  if ("error" in result) return result;
  if (result.value === 0) return { error: "Diese Einheit ist leer." };

  revalidatePath("/admin/einheiten");
  revalidatePath(`/admin/einheiten/${sourceUnitId}`);
  revalidatePath(`/admin/einheiten/${targetUnitId}`);
  return { success: true as const };
}

/** Zahlen für den Bestätigungsdialog von „Alle Spiele umlagern“ (#1031). */
export async function previewUnitTreeMove(sourceUnitId: string) {
  await requireActionPermission("games:manage");

  const { movable, skipped } = await planUnitTreeMove(prisma, sourceUnitId);
  return { movableCount: movable.length, skipped };
}

/**
 * Bucht alle Spiele aus `sourceUnitId` und sämtlichen Unterebenen nach
 * `targetUnitId` — auch in eine Event-Einheit. Regale und Boxen bleiben stehen
 * (#1031).
 */
export async function moveAllUnitGames(
  sourceUnitId: string,
  targetUnitId: string,
) {
  const { meeple: actor } = await requireActionPermission("games:manage");

  const target = await prisma.storageUnit.findUnique({
    where: { id: targetUnitId },
  });
  if (!target || target.retiredAt) {
    return { error: "Zieleinheit nicht gefunden oder stillgelegt." };
  }

  const result = await toResult(() =>
    moveUnitTreeGames({ sourceUnitId, targetUnitId, actorMeepleId: actor.id }),
  );
  if ("error" in result) return result;
  const { moved } = result.value;
  if (moved === 0) return { error: "Hier liegt kein umlagerbares Spiel." };

  revalidatePath("/admin/einheiten", "layout");
  return { success: true as const };
}
