import { prisma } from "@/lib/utils/prisma";
import { LOGIN_BACKOFF_CAP_SECONDS } from "@/lib/utils/rate-limit";
import { memberFullName } from "@/lib/members/member-display-name";

/** Key-Präfix wie in `src/lib/utils/rate-limit.ts` und der Login-Route. */
export const LOGIN_EMAIL_PREFIX = "login:email:";

export type LoginLock = {
  email: string;
  /** Name zum Konto — ohne passendes Konto die E-Mail. */
  name: string;
  failCount: number;
  hasAccount: boolean;
  /** Zusätzlich von Hand gesperrt — „Freigeben" fragt dann gesondert nach. */
  isManuallyLocked: boolean;
};

/**
 * Gerade wirkende Login-Sperren am 8-Stunden-Deckel (#326, #858). IP und
 * Standort werden bewusst nicht geladen. Nur für `members:manage` aufrufen.
 */
export async function getActiveLoginLocks(
  now: Date = new Date(),
): Promise<LoginLock[]> {
  const rows = await prisma.rateLimitAttempt.findMany({
    where: {
      key: { startsWith: LOGIN_EMAIL_PREFIX },
      currentCooldownSecs: LOGIN_BACKOFF_CAP_SECONDS,
      // Abgelaufene Sperren zählen nicht mehr.
      lastFailedAt: {
        gt: new Date(now.getTime() - LOGIN_BACKOFF_CAP_SECONDS * 1000),
      },
    },
    select: { key: true, failCount: true, manuallyLockedAt: true },
  });
  if (rows.length === 0) return [];

  const emails = rows.map((row) => row.key.slice(LOGIN_EMAIL_PREFIX.length));
  const accounts = await prisma.authUser.findMany({
    where: { email: { in: emails, mode: "insensitive" } },
    select: { id: true, name: true, email: true },
  });
  const members = await prisma.member.findMany({
    where: { email: { in: emails, mode: "insensitive" } },
    select: { email: true, firstName: true, lastName: true },
  });
  const byEmail = <T extends { email: string | null }>(items: T[]) =>
    new Map(items.map((item) => [item.email?.toLowerCase(), item]));
  const accountByEmail = byEmail(accounts);
  const memberByEmail = byEmail(members);

  return rows.map((row, index) => {
    const email = emails[index];
    const account = accountByEmail.get(email);
    const member = memberByEmail.get(email);
    return {
      email,
      name: (member && memberFullName(member)) || account?.name || email,
      failCount: row.failCount,
      hasAccount: Boolean(account),
      isManuallyLocked: row.manuallyLockedAt !== null,
    };
  });
}
