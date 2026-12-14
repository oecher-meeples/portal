import { StorageUnitKind } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "../src/lib/utils/prisma";
import { UNSORTIERT_CODE } from "../src/lib/inventory/codes";

/**
 * Legt einen Login im self-hosted better-auth an (`AuthUser` + Credential-
 * `AuthAccount`, docs/adr/0015) — dieselbe Form, die better-auths eigenes
 * Sign-up schreibt: `providerId = "credential"`, `accountId = userId`,
 * sonst findet der Sign-in das Passwort nicht.
 *
 * #370: ein bereits existierender User bricht hier NICHT früh ab, sondern
 * synct den Passwort-Hash auf den aktuell übergebenen Wert — sonst bleibt
 * nach einer Passwort-Änderung in `.env.local` (z. B. `SEED_ADMIN_PASSWORD`)
 * der alte Hash bestehen und der Login schlägt trotz "korrektem" Passwort
 * fehl, ohne dass Rate-Limiting oder ein Code-Bug beteiligt wäre.
 */
export async function upsertAuthUser({
  email,
  password,
  name,
}: {
  email: string;
  password: string;
  name: string;
}) {
  const normalizedEmail = email.trim().toLowerCase();
  const hashedPassword = await hashPassword(password);

  const existing = await prisma.authUser.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });
  if (existing) {
    await prisma.authAccount.upsert({
      where: {
        providerId_accountId: {
          providerId: "credential",
          accountId: existing.id,
        },
      },
      update: { password: hashedPassword },
      create: {
        accountId: existing.id,
        providerId: "credential",
        userId: existing.id,
        password: hashedPassword,
      },
    });
    console.log(
      `Auth-User "${normalizedEmail}" existiert bereits, Passwort synchronisiert.`,
    );
    return existing.id;
  }

  const userId = randomUUID();
  await prisma.authUser.create({
    data: {
      id: userId,
      name,
      email: normalizedEmail,
      emailVerified: true,
      accounts: {
        create: {
          accountId: userId,
          providerId: "credential",
          password: hashedPassword,
        },
      },
    },
  });

  console.log(`Auth-Test-User "${normalizedEmail}" angelegt (id: ${userId}).`);
  return userId;
}

export async function ensureMeeple(
  neonAuthUserId: string,
  displayName: string,
) {
  return prisma.meeple.upsert({
    where: { neonAuthUserId },
    update: {},
    create: { neonAuthUserId, displayName },
  });
}

export async function nextMemberNumber(): Promise<number> {
  const highestNumber = await prisma.member.aggregate({
    _max: { memberNumber: true },
  });
  return (highestNumber._max.memberNumber ?? 0) + 1;
}

/** Die feste Einheit „Unsortiert" (`UNSORTIERT_CODE`) — geteilt von Demo-
 * und Release-Seed; ein Re-Seed setzt nur den Keeper neu. */
export async function ensureUnsortiertUnit(keeperMeepleId: string) {
  return prisma.storageUnit.upsert({
    where: { code: UNSORTIERT_CODE },
    update: { keeperMeepleId },
    create: {
      code: UNSORTIERT_CODE,
      kind: StorageUnitKind.BOX,
      label: "Unsortiert",
      keeperMeepleId,
    },
  });
}
