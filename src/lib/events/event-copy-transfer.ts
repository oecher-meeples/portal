/**
 * Ein einzelnes Exemplar zum Event buchen und wieder abziehen (#1045). Anders
 * als „Spiele bewegen“ (#718) direkt von der Spieledetailseite.
 */
import { GameInventoryStatus, HoldingOrigin } from "@prisma/client";
import { prisma, type DbClient } from "@/lib/utils/prisma";
import { UserFacingError } from "@/lib/utils/action-result";
import { closeAndOpen } from "@/lib/ludothek/holdings";
import { UNSORTIERT_CODE } from "@/lib/inventory/codes";
import { ensureUnsortiertUnit } from "@/lib/ludothek/holdings-lookup";
import { findUnitAncestor, unitChainLabel } from "@/lib/ludothek/unit-chain";
import {
  isEventInOperationWindow,
  isEventRunning,
} from "@/lib/events/upcoming";

export type EventTargetUnit = { id: string; label: string };

async function loadUnits(db: DbClient) {
  const units = await db.storageUnit.findMany({
    orderBy: { label: "asc" },
    select: {
      id: true,
      code: true,
      label: true,
      parentUnitId: true,
      retiredAt: true,
      eventId: true,
      createdForEventId: true,
    },
  });
  return {
    units,
    unitById: new Map(units.map((u) => [u.id, u])),
    parentById: new Map(units.map((u) => [u.id, u.parentUnitId])),
  };
}

type Units = Awaited<ReturnType<typeof loadUnits>>;

function isInTreeOf({ unitById, parentById }: Units, eventId: string) {
  return (unitId: string) =>
    findUnitAncestor(
      unitId,
      parentById,
      (id) => unitById.get(id)?.eventId === eventId,
    ) !== null;
}

function toTarget({ unitById }: Units) {
  return (unit: { id: string; code: string }): EventTargetUnit => ({
    id: unit.id,
    label: `${unit.code} · ${unitChainLabel(unit.id, unitById)}`,
  });
}

function eventUnits(all: Units, eventId: string) {
  const inTree = isInTreeOf(all, eventId);
  return (
    all.units
      .filter((unit) => !unit.retiredAt && inTree(unit.id))
      // Die Event-Einheit selbst zuerst.
      .sort((a, b) => Number(b.eventId !== null) - Number(a.eventId !== null))
  );
}

/** Aktive Einheiten, die zu keinem Event gehören; „Unsortiert“ zuerst. */
function nonEventUnits(all: Units) {
  const { units, unitById, parentById } = all;
  return units
    .filter(
      (unit) =>
        !unit.retiredAt &&
        !unit.createdForEventId &&
        !findUnitAncestor(unit.id, parentById, (id) =>
          Boolean(unitById.get(id)?.eventId),
        ),
    )
    .sort(
      (a, b) =>
        Number(b.code === UNSORTIERT_CODE) - Number(a.code === UNSORTIERT_CODE),
    );
}

export async function listEventAddTargets(eventId: string) {
  const all = await loadUnits(prisma);
  return eventUnits(all, eventId).map(toTarget(all));
}

export async function listEventRemoveTargets() {
  const unsortiert = await ensureUnsortiertUnit();
  const all = await loadUnits(prisma);
  return {
    defaultUnitId: unsortiert.id,
    targets: nonEventUnits(all).map(toTarget(all)),
  };
}

async function requireMovableEvent(eventId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, startsAt: true, endsAt: true },
  });
  if (
    !event ||
    !(isEventInOperationWindow(event) || (await isEventRunning(event)))
  ) {
    throw new UserFacingError(
      "Spiele lassen sich nur rund um das Event hinzufügen oder entfernen.",
    );
  }
}

async function loadBooking(tx: DbClient, gameCopyId: string) {
  const [copy, previous, openLoan] = await Promise.all([
    tx.gameCopy.findUnique({
      where: { id: gameCopyId },
      select: { status: true },
    }),
    tx.gameHolding.findFirst({ where: { gameCopyId, endedAt: null } }),
    tx.eventLoan.findFirst({
      where: { gameCopyId, returnedAt: null },
      select: { id: true },
    }),
  ]);
  if (!copy || !previous) {
    throw new UserFacingError("Exemplar wurde nicht gefunden.");
  }
  if (copy.status === GameInventoryStatus.DEINVENTARISED) {
    throw new UserFacingError("Das Exemplar ist deinventarisiert.");
  }
  if (openLoan) {
    throw new UserFacingError(
      "Das Exemplar ist beim Event verliehen — erst zurücknehmen.",
    );
  }
  return previous;
}

type Booking = {
  gameCopyId: string;
  eventId: string;
  toUnitId: string;
  actorMeepleId: string;
};

/** Aus einer Einheit oder von einer Person in eine Einheit des Events. */
export async function addCopyToEvent({
  gameCopyId,
  eventId,
  toUnitId,
  actorMeepleId,
}: Booking) {
  await requireMovableEvent(eventId);
  return prisma.$transaction(async (tx) => {
    const all = await loadUnits(tx);
    if (!eventUnits(all, eventId).some((unit) => unit.id === toUnitId)) {
      throw new UserFacingError("Die Einheit gehört nicht zu diesem Event.");
    }
    const previous = await loadBooking(tx, gameCopyId);
    if (previous.unitId && isInTreeOf(all, eventId)(previous.unitId)) {
      throw new UserFacingError("Das Exemplar ist schon beim Event.");
    }
    return closeAndOpen(tx, {
      gameCopyId,
      previous,
      target: { unitId: toUnitId },
      origin: previous.unitId ? HoldingOrigin.RELOCATION : HoldingOrigin.RETURN,
      recordedByMeepleId: actorMeepleId,
      confirmedAt: new Date(),
    });
  });
}

/** Aus den Einheiten des Events in eine Einheit, die zu keinem Event gehört. */
export async function removeCopyFromEvent({
  gameCopyId,
  eventId,
  toUnitId,
  actorMeepleId,
}: Booking) {
  await requireMovableEvent(eventId);
  return prisma.$transaction(async (tx) => {
    const all = await loadUnits(tx);
    if (!nonEventUnits(all).some((unit) => unit.id === toUnitId)) {
      throw new UserFacingError("Diese Einheit ist kein gültiges Ziel.");
    }
    const previous = await loadBooking(tx, gameCopyId);
    if (!previous.unitId || !isInTreeOf(all, eventId)(previous.unitId)) {
      throw new UserFacingError("Das Exemplar ist nicht beim Event.");
    }
    return closeAndOpen(tx, {
      gameCopyId,
      previous,
      target: { unitId: toUnitId },
      origin: HoldingOrigin.RELOCATION,
      recordedByMeepleId: actorMeepleId,
      confirmedAt: new Date(),
    });
  });
}
