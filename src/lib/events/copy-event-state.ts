/**
 * Verhältnis eines Exemplars zum aktuellen Event (#1045) — Grundlage der
 * Event-Aktionen in ⋮-Menü und Quick-Actions: Ist es dort, ist es verliehen,
 * und was darf die Session?
 */
import { findActionActor } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import {
  isEventInOperationWindow,
  isEventRunning,
  pickOperationEvent,
} from "@/lib/events/upcoming";
import { findEventTestEvent } from "@/lib/events/event-test-server";
import { findUnitAncestor } from "@/lib/ludothek/unit-chain";
import type { CopyEventState } from "@/lib/ludothek/copy-actions";

type EventRef = {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date | null;
};

type EventUnitRow = {
  id: string;
  parentUnitId: string | null;
  retiredAt: Date | null;
  event: EventRef | null;
};

/** Events mit aktiver Einheit, die gerade bedient werden (Betriebsfenster oder laufend/Event-Test). */
async function loadActiveEvents(units: EventUnitRow[], now: Date) {
  const testEventId = (await findEventTestEvent())?.id ?? null;
  const events = units.flatMap((unit) =>
    unit.event && !unit.retiredAt ? [{ ...unit.event, unitId: unit.id }] : [],
  );
  return {
    testEventId,
    events: events.filter(
      (event) =>
        event.id === testEventId || isEventInOperationWindow(event, now),
    ),
  };
}

async function loadRights(eventId: string, canManageGames: boolean) {
  const eventRole = { eventId };
  const [loanActor, moveActor] = await Promise.all([
    findActionActor("event:games", { eventRole, eventOperate: { eventId } }),
    findActionActor("event:games", { eventRole }),
  ]);
  return {
    canLoan: loanActor !== null,
    canMove: canManageGames || moveActor !== null,
  };
}

/**
 * Je Exemplar das Event, auf das sich die Aktionen beziehen: das, in dessen
 * Einheit(en) es liegt, sonst das Standard-Event des Event-Betriebs. Ohne
 * passendes Event oder ohne jedes Recht fehlt der Eintrag.
 */
export async function loadCopyEventStates(
  gameCopyIds: string[],
  { canManageGames }: { canManageGames: boolean },
  now: Date = new Date(),
): Promise<Map<string, CopyEventState>> {
  const units: EventUnitRow[] = await prisma.storageUnit.findMany({
    select: {
      id: true,
      parentUnitId: true,
      retiredAt: true,
      event: {
        select: { id: true, title: true, startsAt: true, endsAt: true },
      },
    },
  });
  const { events, testEventId } = await loadActiveEvents(units, now);
  const fallback =
    events.find((event) => event.id === testEventId) ??
    pickOperationEvent(events, now);
  if (!fallback) return new Map();

  const [holdings, openLoans] = await Promise.all([
    prisma.gameHolding.findMany({
      where: { gameCopyId: { in: gameCopyIds }, endedAt: null },
      select: { gameCopyId: true, unitId: true },
    }),
    prisma.eventLoan.findMany({
      where: { gameCopyId: { in: gameCopyIds }, returnedAt: null },
      select: { gameCopyId: true, eventId: true },
    }),
  ]);
  const parentById = new Map(units.map((u) => [u.id, u.parentUnitId]));
  const eventByUnit = new Map(events.map((event) => [event.unitId, event]));
  const unitByCopy = new Map(holdings.map((h) => [h.gameCopyId, h.unitId]));
  const loanByCopy = new Map(openLoans.map((l) => [l.gameCopyId, l.eventId]));

  const rights = new Map<string, ReturnType<typeof loadRights>>();
  const states = new Map<string, CopyEventState>();
  for (const gameCopyId of gameCopyIds) {
    const unitId = unitByCopy.get(gameCopyId);
    const rootId = unitId
      ? findUnitAncestor(unitId, parentById, (id) => eventByUnit.has(id))
      : null;
    const current = rootId ? eventByUnit.get(rootId)! : null;
    const event = current ?? fallback;

    if (!rights.has(event.id)) {
      rights.set(event.id, loadRights(event.id, canManageGames));
    }
    const { canLoan, canMove } = await rights.get(event.id)!;
    if (!canLoan && !canMove) continue;

    states.set(gameCopyId, {
      eventId: event.id,
      title: event.title,
      inEvent: current !== null,
      onLoan: loanByCopy.has(gameCopyId),
      canLoan: canLoan && (await isEventRunning(event, now)),
      canMove,
    });
  }
  return states;
}
