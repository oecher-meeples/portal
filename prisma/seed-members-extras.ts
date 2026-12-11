import { BankDataAccessKind, PendingChangeKind } from "@prisma/client";
import { prisma } from "../src/lib/utils/prisma";
import { demoDate } from "./seed-data/demo-time";
import type { DemoContext } from "./seed-demo-context";

/** Änderungsanträge: unbestätigt, wartet auf Freigabe, freigegeben, abgelehnt. */
async function seedPendingChanges(context: DemoContext) {
  const changes = [
    { key: "unbestaetigt" },
    { key: "offen", confirmedAt: demoDate(-2) },
    {
      key: "freigegeben",
      confirmedAt: demoDate(-20),
      approvedAt: demoDate(-18),
      approvedByUserId: context.adminUserId,
    },
    {
      key: "abgelehnt",
      confirmedAt: demoDate(-10),
      rejectedAt: demoDate(-9),
      rejectedByUserId: context.adminUserId,
      rejectionReason: "Bitte mit Nachweis erneut einreichen.",
    },
  ];
  for (const [index, { key, ...state }] of changes.entries()) {
    const id = `demo-antrag-${key}`;
    const data = { requestedAt: demoDate(-21 + index), ...state };
    await prisma.pendingChange.upsert({
      where: { id },
      update: data,
      create: {
        id,
        memberId: context.memberIds[index % context.memberIds.length],
        kind: PendingChangeKind.MEMBER_STAMMDATEN,
        newValue: "",
        fieldsJson: JSON.stringify({
          city: { old: "Aachen", new: "Herzogenrath" },
        }),
        ...data,
      },
    });
  }
}

/** Einladungen: offen, abgelaufen, eingelöst, widerrufen. */
async function seedInvites(context: DemoContext) {
  await prisma.inviteSettings.upsert({
    where: { id: "singleton" },
    update: {},
    create: { id: "singleton", defaultDays: 7 },
  });
  const invites = [
    { key: "offen", expiresAt: demoDate(7) },
    { key: "abgelaufen", expiresAt: demoDate(-3) },
    { key: "eingeloest", expiresAt: demoDate(2), redeemedAt: demoDate(-4) },
    { key: "widerrufen", expiresAt: demoDate(5), revokedAt: demoDate(-1) },
  ];
  for (const { key, ...state } of invites) {
    const token = `demo-einladung-${key}`;
    await prisma.invite.upsert({
      where: { token },
      update: state,
      create: {
        token,
        email: `einladung.${key}@example.org`,
        createdByUserId: context.adminUserId,
        expiresIn: 7,
        ...state,
      },
    });
  }
}

async function seedTshirtSizes(context: DemoContext) {
  for (const [sortOrder, label] of ["S", "M", "L", "XL"].entries()) {
    const size = await prisma.tshirtSize.upsert({
      where: { label },
      update: {},
      create: { label, sortOrder },
    });
    const memberId = context.memberIds[sortOrder];
    if (!memberId) continue;
    await prisma.member.update({
      where: { id: memberId },
      data: { tshirtSizeId: size.id },
    });
  }
}

async function seedDeletionAndBankLog(context: DemoContext) {
  const requestedAt = demoDate(-5);
  await prisma.deletionRequest.upsert({
    where: { id: "demo-loeschantrag" },
    update: { requestedAt },
    create: {
      id: "demo-loeschantrag",
      meepleId: context.meeple("tobias"),
      requestedAt,
    },
  });
  const accesses = [
    {
      id: "demo-bankzugriff-einzeln",
      kind: BankDataAccessKind.SINGLE_REVEAL,
      subjectMeepleId: context.meeple("lea"),
      at: demoDate(-8),
    },
    {
      id: "demo-bankzugriff-export",
      kind: BankDataAccessKind.CSV_EXPORT,
      subjectMeepleId: null,
      at: demoDate(-40),
    },
  ];
  for (const access of accesses) {
    await prisma.bankDataAccessLog.upsert({
      where: { id: access.id },
      update: { at: access.at },
      create: { ...access, accessedByMeepleId: context.meeple("kassenwart") },
    });
  }
}

export async function seedDemoMemberExtras(context: DemoContext) {
  await seedPendingChanges(context);
  await seedInvites(context);
  await seedTshirtSizes(context);
  await seedDeletionAndBankLog(context);
  console.log("Demo-Daten für die Mitgliederverwaltung angelegt.");
}
