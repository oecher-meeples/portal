import {
  EventVisibility,
  ExplainerExperienceLevel,
  HelperPhase,
  PrivateEventLoanStatus,
  StorageUnitKind,
} from "@prisma/client";
import { prisma } from "../src/lib/utils/prisma";
import { eventUnitLabel } from "../src/lib/ludothek/event-unit-label";
import { guestNameKey } from "../src/lib/events/guest-import-csv";
import { demoDate } from "./seed-data/demo-time";
import type { DemoContext } from "./seed-demo-context";

/** Laufend (Gäste-Modus, Kasse, Ausleihe), kommend (Helfersuche) und
 * vergangen (Historie). `days` = Abstand je Veranstaltungstag zu heute. */
const DEMO_EVENTS = [
  {
    id: "demo-event-laufend",
    slug: "demo-spieletag-heute",
    title: "Demo-Spieletag (läuft heute)",
    days: [0],
    helperPhase: HelperPhase.CONFIRMATION_REQUESTED,
    hasBringAndBuyMarket: true,
  },
  {
    id: "demo-event-kommend",
    slug: "demo-spielewochenende",
    title: "Demo-Spielewochenende",
    days: [30, 31],
    helperPhase: HelperPhase.SEEKING,
    hasBringAndBuyMarket: true,
  },
  {
    id: "demo-event-vergangen",
    slug: "demo-spieleabend-vergangen",
    title: "Demo-Spieleabend (vorbei)",
    days: [-45],
    helperPhase: HelperPhase.CONFIRMATION_REQUESTED,
    hasBringAndBuyMarket: false,
  },
];

type DemoEvent = (typeof DEMO_EVENTS)[number];

const dayId = (event: DemoEvent, index: number) => `${event.id}-tag-${index}`;

async function seedEvent(event: DemoEvent) {
  const data = {
    title: event.title,
    startsAt: demoDate(event.days[0], 0),
    endsAt: demoDate(event.days.at(-1)!, 23, 59),
    location: "Vereinsheim",
    helperPhase: event.helperPhase,
    hasBringAndBuyMarket: event.hasBringAndBuyMarket,
    hasClubGames: true,
    visibility: EventVisibility.PUBLIC,
  };
  const saved = await prisma.event.upsert({
    where: { id: event.id },
    update: data,
    create: { id: event.id, slug: event.slug, ...data },
  });

  // Rückwärts: ein späterer Lauf schiebt die Tage nach vorn, sonst stieße
  // Tag 1 auf das alte Datum von Tag 2 (`@@unique([eventId, date])`).
  for (let index = event.days.length - 1; index >= 0; index -= 1) {
    const offset = event.days[index];
    const day = {
      date: demoDate(offset, 0),
      startsAt: demoDate(offset, 0),
      endsAt: demoDate(offset, 23, 59),
    };
    await prisma.eventDay.upsert({
      where: { id: dayId(event, index) },
      update: day,
      create: { id: dayId(event, index), eventId: event.id, ...day },
    });
  }
  return saved;
}

/** Je Tag eine Schicht pro Helferrolle, dazu feste und unbestätigte Buchungen
 * sowie eine Verfügbarkeitsmeldung. */
async function seedShifts(event: DemoEvent, context: DemoContext) {
  const roles = await prisma.helperRole.findMany({ orderBy: { name: "asc" } });
  const guest = await prisma.guest.upsert({
    where: { id: "demo-gast-helfer" },
    update: {},
    create: {
      id: "demo-gast-helfer",
      name: "Gisela Gasthelferin",
      nameKey: guestNameKey("Gisela Gasthelferin"),
    },
  });

  for (const [index, offset] of event.days.entries()) {
    for (const role of roles) {
      const id = `${dayId(event, index)}-${role.id}`;
      const times = {
        targetStartsAt: demoDate(offset, 0),
        targetEndsAt: demoDate(offset, 23, 59),
      };
      await prisma.shift.upsert({
        where: { id },
        update: times,
        create: {
          id,
          eventId: event.id,
          dayId: dayId(event, index),
          roleId: role.id,
          capacity: 4,
          ...times,
        },
      });

      // Die Kasse bucht das Systemkonto den ganzen Tag (Kassenrechte).
      const bookings =
        role.name === "Kasse"
          ? [{ key: "kasse", meepleId: context.cashierMeepleId, firm: true }]
          : [
              { key: "lea", meepleId: context.meeple("lea"), firm: true },
              {
                key: "tobias",
                meepleId: context.meeple("tobias"),
                firm: false,
              },
              { key: "gast", guestId: guest.id, firm: true },
            ];
      for (const { key, firm, ...helper } of bookings) {
        const booking = {
          startsAt: times.targetStartsAt,
          endsAt: times.targetEndsAt,
          confirmedAt: firm ? demoDate(-1) : null,
        };
        await prisma.shiftBooking.upsert({
          where: { id: `${id}-${key}` },
          update: booking,
          create: {
            id: `${id}-${key}`,
            shiftId: id,
            ...helper,
            ...booking,
          },
        });
      }
    }

    const meepleId = context.meeple("mutter");
    const times = {
      startsAt: demoDate(offset, 12),
      endsAt: demoDate(offset, 18),
      comment: "Kann auch spontan länger.",
    };
    const availability = await prisma.helperAvailability.upsert({
      where: { meepleId_dayId: { meepleId, dayId: dayId(event, index) } },
      update: times,
      create: { meepleId, dayId: dayId(event, index), ...times },
    });
    await prisma.helperAvailabilityRole.createMany({
      data: roles.slice(0, 2).map((role) => ({
        availabilityId: availability.id,
        roleId: role.id,
      })),
      skipDuplicates: true,
    });
  }
}

/** Erklärbären samt Anwesenheit und ein privates Exemplar je Zustand. */
async function seedExplainersAndLoans(context: DemoContext) {
  const games = await prisma.boardGame.findMany({
    orderBy: { title: "asc" },
    take: 3,
    select: { id: true },
  });
  const levels = Object.values(ExplainerExperienceLevel);
  const statuses = Object.values(PrivateEventLoanStatus);

  for (const [index, game] of games.entries()) {
    const meepleId = context.meeple(index === 2 ? "tobias" : "lea");
    await prisma.explainerGame.upsert({
      where: { meepleId_boardGameId: { meepleId, boardGameId: game.id } },
      update: {},
      create: {
        meepleId,
        boardGameId: game.id,
        level: levels[index % levels.length],
      },
    });

    const status = statuses[index % statuses.length];
    const issued = status !== PrivateEventLoanStatus.OFFERED;
    const loan = {
      status,
      issuedAt: issued ? demoDate(0, 11) : null,
      issuedByMeepleId: issued ? context.meeple("spielewart") : null,
      returnedAt:
        status === PrivateEventLoanStatus.RETURNED ? demoDate(0, 12) : null,
    };
    const key = {
      eventId: "demo-event-laufend",
      ownerMeepleId: context.meeple("lea"),
      boardGameId: game.id,
    };
    await prisma.privateEventLoan.upsert({
      where: { eventId_ownerMeepleId_boardGameId: key },
      update: loan,
      create: { ...key, ...loan },
    });
  }

  for (const event of DEMO_EVENTS) {
    for (const key of ["lea", "tobias"]) {
      const attendance = {
        eventId: event.id,
        meepleId: context.meeple(key),
      };
      await prisma.explainerAttendance.upsert({
        where: { eventId_meepleId: attendance },
        update: {},
        create: attendance,
      });
    }
  }
}

/** Ein Regal, das zum laufenden Event mitgenommen wurde. */
async function seedEventShelf(
  event: { id: string; title: string; startsAt: Date },
  context: DemoContext,
) {
  // Nicht `ensureEventUnit`: dessen Importkette zieht `server-only` nach.
  const label = eventUnitLabel(event);
  const eventUnit = await prisma.storageUnit.upsert({
    where: { eventId: event.id },
    update: { label, retiredAt: null },
    create: {
      code: "OM-E-9000",
      kind: StorageUnitKind.EVENT,
      label,
      eventId: event.id,
    },
  });
  await prisma.storageUnit.upsert({
    where: { code: "OM-E-9001" },
    update: { parentUnitId: eventUnit.id },
    create: {
      code: "OM-E-9001",
      kind: StorageUnitKind.SHELF,
      label: "Demo-Eventregal",
      parentUnitId: eventUnit.id,
      keeperMeepleId: context.meeple("spielewart"),
    },
  });
}

export async function seedDemoEvents(context: DemoContext) {
  for (const event of DEMO_EVENTS) {
    const saved = await seedEvent(event);
    await seedShifts(event, context);
    if (event.id === "demo-event-laufend") {
      await seedEventShelf(saved, context);
    }
  }
  await seedExplainersAndLoans(context);
  console.log(`${DEMO_EVENTS.length} Demo-Events mit Helferplanung angelegt.`);
}
