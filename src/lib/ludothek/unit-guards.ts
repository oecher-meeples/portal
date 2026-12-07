import type { DbClient } from "@/lib/utils/prisma";
import { UnitLockedError, UnitRejectsGamesError } from "@/lib/ludothek/errors";

/**
 * Regeln für gesperrte Einheiten und „Kann Spiele aufnehmen“ (#1113). Sie
 * greifen an den einzigen Schreibstellen (`applyUnitMove`, `closeAndOpen`),
 * damit kein Weg — Action, Sammelbuchung, Drag & Drop — daran vorbeiführt.
 */

/** Wirft, wenn `unitId` gesperrt ist oder in eine gesperrte Einheit käme —
 * nur bei einem tatsächlichen Wechsel des Parents. */
export async function requireUnitParentChangeAllowed(
  tx: DbClient,
  unitId: string,
  parentUnitId: string | null,
) {
  const unit = await tx.storageUnit.findUnique({
    where: { id: unitId },
    select: { label: true, locked: true, parentUnitId: true },
  });
  if (!unit || unit.parentUnitId === parentUnitId) return;
  if (unit.locked) {
    throw new UnitLockedError(
      `„${unit.label}“ ist gesperrt und lässt sich nicht umlagern.`,
    );
  }
  if (!parentUnitId) return;
  const parent = await tx.storageUnit.findUnique({
    where: { id: parentUnitId },
    select: { label: true, locked: true },
  });
  if (parent?.locked) {
    throw new UnitLockedError(
      `„${parent.label}“ ist gesperrt, es kommt keine Einheit hinein.`,
    );
  }
}

/** Wirft, wenn ein Spiel neu in `unitId` käme, die keine Spiele aufnimmt. */
export async function requireUnitAcceptsGames(
  tx: DbClient,
  unitId: string,
  previousUnitId: string | null,
) {
  if (unitId === previousUnitId) return;
  const unit = await tx.storageUnit.findUnique({
    where: { id: unitId },
    select: { label: true, acceptsGames: true },
  });
  if (unit?.acceptsGames === false) throw new UnitRejectsGamesError(unit.label);
}
