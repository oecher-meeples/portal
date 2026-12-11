import {
  GameInventoryStatus,
  HoldingOrigin,
  StorageUnitKind,
} from "@prisma/client";
import { prisma } from "../src/lib/utils/prisma";
import { demoDate } from "./seed-data/demo-time";
import type { DemoContext } from "./seed-demo-context";

const NOTE_UNCONFIRMED = "Demo: unbestätigte Übergabe (Seed)";

async function seedAlternateNames() {
  const catan = await prisma.boardGame.findFirst({
    where: { title: "Catan" },
    select: { id: true },
  });
  if (!catan) return;
  await prisma.boardGameAlternateName.upsert({
    where: { id: "demo-alternativtitel" },
    update: {},
    create: {
      id: "demo-alternativtitel",
      boardGameId: catan.id,
      name: "Die Siedler von Catan",
      note: "Titel bis 2015",
    },
  });
}

/** Ein Regal, das einmal umgezogen ist. */
async function seedUnitMoves(context: DemoContext) {
  const keeper = context.meeple("spielewart");
  const unit = await prisma.storageUnit.upsert({
    where: { code: "OM-E-9002" },
    update: {},
    create: {
      code: "OM-E-9002",
      kind: StorageUnitKind.SHELF,
      label: "Demo-Lagerregal",
      locationNote: "Keller Vereinsheim",
      keeperMeepleId: keeper,
    },
  });
  const moves = [
    {
      id: "demo-umzug-1",
      locationNote: "Dachboden",
      startedAt: demoDate(-200),
      endedAt: demoDate(-60),
    },
    {
      id: "demo-umzug-2",
      locationNote: "Keller Vereinsheim",
      startedAt: demoDate(-60),
      endedAt: null,
    },
  ];
  for (const move of moves) {
    await prisma.storageUnitMove.upsert({
      where: { id: move.id },
      update: { startedAt: move.startedAt, endedAt: move.endedAt },
      create: {
        ...move,
        unitId: unit.id,
        keeperMeepleId: keeper,
        recordedByMeepleId: keeper,
      },
    });
  }
}

/** Exemplare, die noch nie bewegt wurden — nur an denen wird etwas verändert. */
async function untouchedCopies(count: number) {
  const copies = await prisma.gameCopy.findMany({
    orderBy: { slug: "desc" },
    select: {
      id: true,
      status: true,
      holdings: { select: { id: true, unitId: true, endedAt: true } },
    },
  });
  return copies
    .filter(
      (copy) =>
        copy.status === GameInventoryStatus.ACTIVE &&
        copy.holdings.length === 1 &&
        copy.holdings[0].unitId &&
        copy.holdings[0].endedAt === null,
    )
    .slice(0, count);
}

/** Je ein Exemplar „in Wartung“, „Übergabe unbestätigt“ und bei dem Mitglied,
 * dessen Mitgliedschaft in Kürze endet. */
async function seedCopyStates(context: DemoContext) {
  const alreadySeeded = await prisma.gameHolding.count({
    where: { note: NOTE_UNCONFIRMED },
  });
  if (alreadySeeded > 0) return;

  const [broken, handover, kept] = await untouchedCopies(3);
  if (!broken || !handover || !kept) return;
  await prisma.gameCopy.update({
    where: { id: broken.id },
    data: {
      status: GameInventoryStatus.MAINTENANCE,
      condition: "Karten fehlen",
    },
  });

  const loans = [
    {
      copy: handover,
      vereinsmitgliedId: context.memberIds[0],
      origin: HoldingOrigin.HANDOVER,
      confirmedAt: null,
      note: NOTE_UNCONFIRMED,
    },
    {
      copy: kept,
      vereinsmitgliedId: context.leavingMemberId,
      origin: HoldingOrigin.LOAN,
      confirmedAt: demoDate(-3),
      note: "Demo: offene Ausleihe vor Austritt (Seed)",
    },
  ];
  for (const { copy, ...holding } of loans) {
    await prisma.$transaction([
      prisma.gameHolding.update({
        where: { id: copy.holdings[0].id },
        data: { endedAt: demoDate(-3) },
      }),
      prisma.gameHolding.create({
        data: {
          gameCopyId: copy.id,
          startedAt: demoDate(-3),
          recordedByMeepleId: context.meeple("spielewart"),
          ...holding,
        },
      }),
    ]);
  }
}

/** Ersatzteillager: mit Spielbezug und „Allgemeines“. */
async function seedSpareParts(context: DemoContext) {
  const game = await prisma.boardGame.findFirst({
    orderBy: { title: "asc" },
    select: { id: true, title: true },
  });
  const listings = [
    {
      id: "demo-ersatzteil-spiel",
      title: `Spielfiguren zu ${game?.title ?? "einem Spiel"}`,
      boardGameId: game?.id ?? null,
    },
    {
      id: "demo-ersatzteil-allgemein",
      title: "Sanduhren und Würfel",
      boardGameId: null,
    },
  ];
  for (const listing of listings) {
    await prisma.sparePartListing.upsert({
      where: { id: listing.id },
      update: {},
      create: {
        ...listing,
        condition: "gebraucht",
        description: "Bei Bedarf melden.",
        keeperMeepleId: context.meeple("spielewart"),
      },
    });
  }
}

export async function seedDemoLudothekExtras(context: DemoContext) {
  await seedAlternateNames();
  await seedUnitMoves(context);
  await seedCopyStates(context);
  await seedSpareParts(context);
  console.log("Demo-Daten für Ludothek und Ersatzteillager angelegt.");
}
