import { StorageUnitKind } from "@prisma/client";
import { prisma, type DbClient } from "@/lib/utils/prisma";
import { MAX_UNIT_CHAIN_DEPTH } from "@/lib/ludothek/unit-chain";
import { nextUnitCode } from "@/lib/inventory/codes";
import { eventUnitLabel } from "@/lib/ludothek/event-unit-label";
import { eventOperationWindow } from "@/lib/events/upcoming";
import { applyUnitMove } from "@/lib/ludothek/unit-move";

type EventUnitSource = {
  id: string;
  title: string;
  startsAt: Date;
};

/**
 * Die Event-Einheit eines Events (#273, #718) — gefunden über `eventId`, nicht
 * über den Code, damit eine Titel-/Datumsänderung sie nicht verwaist. Der Code
 * ist ein fortlaufender Box-Code (`OM-BOX-nnnn`, #738), entsteht beim Anlegen
 * und bleibt unverändert; das Label (`<Titel> · <Datum>`) folgt dem Event.
 * Eine stillgelegte Einheit wird zurückgeholt.
 */
export async function ensureEventUnit(
  event: EventUnitSource,
  tx: DbClient = prisma,
) {
  const label = eventUnitLabel(event);
  const existing = await tx.storageUnit.findUnique({
    where: { eventId: event.id },
  });
  if (existing) {
    if (existing.label === label && !existing.retiredAt) return existing;
    return tx.storageUnit.update({
      where: { id: existing.id },
      data: { label, retiredAt: null },
    });
  }

  const codes = await tx.storageUnit.findMany({
    where: { code: { startsWith: "OM-BOX-" } },
    select: { code: true },
  });
  return tx.storageUnit.create({
    data: {
      code: nextUnitCode(
        StorageUnitKind.BOX,
        codes.map((u) => u.code),
      ),
      kind: StorageUnitKind.EVENT,
      label,
      eventId: event.id,
    },
  });
}

/**
 * Legt die Event-Einheit an, sobald ein Event mit „Vereinsspiele dabei“ (#755)
 * den Entwurf verlässt und noch nicht aus dem Betriebsfenster gefallen ist
 * (#718, #737); synchronisiert sonst nur das Label. Entwürfe, Events ohne
 * Flag und Events nach dem Nachlauf bekommen keine neue Einheit.
 */
export async function syncEventUnit(
  event: EventUnitSource & {
    visibility: string;
    hasClubGames: boolean;
    startsAt: Date;
    endsAt: Date | null;
  },
  now: Date = new Date(),
  tx: DbClient = prisma,
) {
  if (!event.hasClubGames || event.visibility === "DRAFT") return null;
  if (
    eventOperationWindow({ startsAt: event.startsAt, endsAt: event.endsAt })
      .until < now
  ) {
    return null;
  }
  return ensureEventUnit(event, tx);
}

/** `rootId` und alle darunter hängenden Einheiten (breitenweise, tiefenbegrenzt). */
export async function collectUnitTree(tx: DbClient, rootId: string) {
  const ids = [rootId];
  let frontier = [rootId];
  for (
    let depth = 0;
    frontier.length && depth < MAX_UNIT_CHAIN_DEPTH;
    depth++
  ) {
    const children = await tx.storageUnit.findMany({
      where: { parentUnitId: { in: frontier } },
      select: { id: true },
    });
    frontier = children.map((c) => c.id).filter((id) => !ids.includes(id));
    ids.push(...frontier);
  }
  return ids;
}

/**
 * Liegt noch ein Exemplar in der Event-Einheit des Events oder einer darunter
 * hängenden Einheit (#755)? `unitId` ist die Event-Einheit für den Umlagerungs-Link.
 */
export async function eventUnitHasGames(
  eventId: string,
  tx: DbClient = prisma,
): Promise<{ hasGames: boolean; unitId: string | null }> {
  const unit = await tx.storageUnit.findUnique({
    where: { eventId },
    select: { id: true },
  });
  if (!unit) return { hasGames: false, unitId: null };
  const treeIds = await collectUnitTree(tx, unit.id);
  const count = await tx.gameHolding.count({
    where: { unitId: { in: treeIds }, endedAt: null },
  });
  return { hasGames: count > 0, unitId: unit.id };
}

/** Die EVENT-Wurzel auf dem Weg von `unitId` nach oben (inklusive), sonst `null`. */
export async function findEventUnitRoot(
  tx: DbClient,
  unitId: string | null,
): Promise<string | null> {
  let currentId = unitId;
  for (let depth = 0; currentId && depth < MAX_UNIT_CHAIN_DEPTH; depth++) {
    const unit: {
      kind: StorageUnitKind;
      eventId: string | null;
      parentUnitId: string | null;
    } | null = await tx.storageUnit.findUnique({
      where: { id: currentId },
      select: { kind: true, eventId: true, parentUnitId: true },
    });
    if (!unit) return null;
    if (unit.kind === StorageUnitKind.EVENT && unit.eventId) return currentId;
    currentId = unit.parentUnitId;
  }
  return null;
}

/**
 * Räumt die Event-Einheit auf (#718), sobald nach Eventbeginn kein Exemplar
 * mehr im Baum liegt: hängende Unter-Einheiten werden abgehängt, die Einheit
 * hart gelöscht — oder stillgelegt, wenn Aufenthalte auf sie zeigen
 * (`GameHolding.unit` ist `Restrict`, die Historie bleibt korrekt).
 */
export async function cleanupEventUnitIfEmpty(
  tx: DbClient,
  eventUnitId: string,
  actorMeepleId: string,
  now: Date = new Date(),
): Promise<"kept" | "deleted" | "retired"> {
  const unit = await tx.storageUnit.findUnique({
    where: { id: eventUnitId },
    include: { event: { select: { startsAt: true } } },
  });
  if (
    !unit ||
    unit.kind !== StorageUnitKind.EVENT ||
    !unit.event ||
    unit.retiredAt ||
    unit.event.startsAt > now
  ) {
    return "kept";
  }

  const treeIds = await collectUnitTree(tx, eventUnitId);
  const stillInside = await tx.gameHolding.count({
    where: { unitId: { in: treeIds }, endedAt: null },
  });
  if (stillInside > 0) return "kept";

  const children = await tx.storageUnit.findMany({
    where: { parentUnitId: eventUnitId },
    select: { id: true, keeperMeepleId: true, locationNote: true },
  });
  for (const child of children) {
    await applyUnitMove(tx, child.id, {
      recordedByMeepleId: actorMeepleId,
      keeperMeepleId: child.keeperMeepleId,
      locationNote: child.locationNote,
      parentUnitId: null,
    });
  }

  const history = await tx.gameHolding.count({
    where: { unitId: eventUnitId },
  });
  if (history === 0) {
    await tx.storageUnit.delete({ where: { id: eventUnitId } });
    return "deleted";
  }
  await tx.storageUnit.update({
    where: { id: eventUnitId },
    data: { retiredAt: now },
  });
  return "retired";
}

/** Hook für jede Bewegung aus `previousUnitId` heraus: räumt die zugehörige Event-Einheit auf, falls leer. */
export async function cleanupEventUnitAfterLeave(
  tx: DbClient,
  previousUnitId: string | null,
  actorMeepleId: string,
) {
  const root = await findEventUnitRoot(tx, previousUnitId);
  if (root) await cleanupEventUnitIfEmpty(tx, root, actorMeepleId);
}

/**
 * Jahreswechsel-Cron (#602/#718): stillgelegte Event-Einheiten ohne Aufenthalte
 * (die Retention hat sie entfernt) endgültig löschen.
 */
export async function deleteRetiredEventUnitsWithoutHistory(
  tx: DbClient = prisma,
): Promise<{ deleted: number }> {
  const result = await tx.storageUnit.deleteMany({
    where: {
      kind: StorageUnitKind.EVENT,
      retiredAt: { not: null },
      holdings: { none: {} },
    },
  });
  return { deleted: result.count };
}
