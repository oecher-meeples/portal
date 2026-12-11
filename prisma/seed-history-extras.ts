import {
  BoardGameKind,
  GameDeletionKind,
  HoldingOrigin,
  PrivateCollectionImportStatus,
} from "@prisma/client";
import { prisma } from "../src/lib/utils/prisma";
import { demoDate } from "./seed-data/demo-time";
import type { DemoContext } from "./seed-demo-context";

const DISPUTE_NOTE = "Demo: abgelehnte Übergabe (Seed)";

/** Feste Id + Zeitstempel: Protokolle und Verlaufseinträge. */
async function seedLogs(context: DemoContext) {
  const by = {
    deletedByMeepleId: context.meeple("spielewart"),
    deletedByName: "Spielewart Demo",
  };
  await prisma.gameDeletionLog.upsert({
    where: { id: "demo-loeschprotokoll" },
    update: {},
    create: {
      id: "demo-loeschprotokoll",
      ...by,
      kind: GameDeletionKind.COPY,
      title: "Demo-Spiel (gelöscht)",
      copiesCount: 1,
      at: demoDate(-30),
    },
  });
  await prisma.bankPermissionGrantLog.upsert({
    where: { id: "demo-bankrecht" },
    update: {},
    create: {
      id: "demo-bankrecht",
      grantedByName: "Admin Demo",
      targetName: "Kassenwart Demo",
      targetMeepleId: context.meeple("kassenwart"),
      roleName: "Kassenwart",
      permissionKeys: ["members.bank.read"],
      at: demoDate(-60),
    },
  });
  const runs = [
    { id: "demo-cron-ok", error: null, runAt: demoDate(-1, 3) },
    { id: "demo-cron-fehler", error: "Demo-Fehler", runAt: demoDate(-2, 3) },
  ];
  for (const run of runs) {
    await prisma.cronRunLog.upsert({
      where: { id: run.id },
      update: { runAt: run.runAt },
      create: { ...run, jobName: "demo-job" },
    });
  }
  const importJob = {
    meepleId: context.meeple("lea"),
    status: PrivateCollectionImportStatus.DONE,
    importedCount: 30,
    finishedAt: demoDate(-5),
  };
  await prisma.privateCollectionImportJob.upsert({
    where: { id: "demo-import" },
    update: {},
    create: { id: "demo-import", ...importJob },
  });
}

/** EAN, enthaltene Erweiterung und alter Einheiten-Code. */
async function seedGameDetails() {
  const copy = await prisma.gameCopy.findFirst({
    where: { boardGame: { title: "Catan" } },
    select: { id: true, boardGameId: true },
  });
  if (copy) {
    await prisma.boardGameEan.upsert({
      where: { ean: "4000000000013" },
      update: {},
      create: { boardGameId: copy.boardGameId, ean: "4000000000013" },
    });
    const expansion = await prisma.boardGame.upsert({
      where: { slug: "demo-erweiterung" },
      update: {},
      create: {
        slug: "demo-erweiterung",
        title: "Catan: Demo-Erweiterung",
        kind: BoardGameKind.BOARDGAME_EXPANSION,
      },
    });
    const key = { gameCopyId: copy.id, boardGameId: expansion.id };
    await prisma.gameCopyExpansion.upsert({
      where: { gameCopyId_boardGameId: key },
      update: {},
      create: key,
    });
  }
  const unit = await prisma.storageUnit.findUnique({
    where: { code: "OM-E-9002" },
  });
  if (!unit) return;
  await prisma.storageUnitCodeAlias.upsert({
    where: { code: "OM-E-8002" },
    update: {},
    create: { code: "OM-E-8002", storageUnitId: unit.id },
  });
}

/** Eine abgelehnte Übergabe: das Exemplar gilt als „ungeklärt“. */
async function seedDispute(context: DemoContext) {
  if (await prisma.gameHolding.count({ where: { note: DISPUTE_NOTE } })) return;
  const holding = await prisma.gameHolding.findFirst({
    where: { endedAt: null, unitId: { not: null } },
    orderBy: { gameCopyId: "asc" },
    select: { id: true, gameCopyId: true },
  });
  if (!holding) return;
  await prisma.gameHolding.update({
    where: { id: holding.id },
    data: { endedAt: demoDate(-1) },
  });
  const rejected = await prisma.gameHolding.create({
    data: {
      gameCopyId: holding.gameCopyId,
      vereinsmitgliedId: context.memberIds[1],
      origin: HoldingOrigin.HANDOVER,
      startedAt: demoDate(-1),
      recordedByMeepleId: context.meeple("spielewart"),
      note: DISPUTE_NOTE,
    },
  });
  await prisma.gameHoldingDispute.create({
    data: {
      holdingId: rejected.id,
      gameCopyId: holding.gameCopyId,
      rejectedByMeepleId: context.meeple("lea"),
      reason: "Habe das Spiel nicht bekommen.",
    },
  });
}

/** LFG-Zusage, Sprachen, Leihe am laufenden Event, Vereins-Einstellungen. */
async function seedCommunity(context: DemoContext) {
  const participant = {
    postId: "demo-lfg-voll",
    meepleId: context.meeple("tobias"),
  };
  await prisma.lfgParticipant.upsert({
    where: { postId_meepleId: participant },
    update: {},
    create: { ...participant, addedByMeepleId: participant.meepleId },
  });

  const language = await prisma.language.upsert({
    where: { name: "Deutsch" },
    update: {},
    create: { name: "Deutsch" },
  });
  const spoken = {
    meepleId: context.meeple("lea"),
    languageId: language.id,
  };
  await prisma.meepleLanguage.upsert({
    where: { meepleId_languageId: spoken },
    update: {},
    create: spoken,
  });

  const copy = await prisma.gameCopy.findFirst({
    orderBy: { inventoryNumber: "asc" },
    select: { id: true, boardGameId: true },
  });
  if (copy) {
    const issuedAt = demoDate(0, 10);
    await prisma.eventLoan.upsert({
      where: { id: "demo-eventleihe" },
      update: { issuedAt },
      create: {
        id: "demo-eventleihe",
        eventId: "demo-event-laufend",
        boardGameId: copy.boardGameId,
        gameCopyId: copy.id,
        issuedAt,
        issuedByMeepleId: context.meeple("spielewart"),
      },
    });
  }

  await prisma.siteSettings.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      bankAccountHolder: "Demo-Verein",
      bankIban: "DE02120300000000202051",
      bankBic: "BYLADEM1001",
    },
  });
}

export async function seedDemoHistoryExtras(context: DemoContext) {
  await seedLogs(context);
  await seedGameDetails();
  await seedDispute(context);
  await seedCommunity(context);
  console.log("Demo-Protokolle und Sonderfälle angelegt.");
}
