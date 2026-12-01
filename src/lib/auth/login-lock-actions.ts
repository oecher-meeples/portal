"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth/server";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { isOwnLoginEmail, OWN_LOCK_MESSAGE } from "@/lib/auth/own-lock";
import { prisma } from "@/lib/utils/prisma";
import { getRequestOrigin } from "@/lib/utils/request-origin";
import {
  adminResetLoginBackoff,
  getLoginBackoffStatus,
} from "@/lib/utils/rate-limit";
import { LOGIN_EMAIL_PREFIX } from "@/lib/auth/rate-limit-alerts";

/** Aktionen des Sperren-Dialogs im Admin-Dashboard (#858, `members:manage`). */

export async function releaseLoginLock(
  email: string,
  { liftManualLock = false }: { liftManualLock?: boolean } = {},
) {
  const actor = await requireActionPermission("members:manage");
  if (isOwnLoginEmail(actor.user.email, email)) {
    return { error: OWN_LOCK_MESSAGE };
  }

  const key = `${LOGIN_EMAIL_PREFIX}${email}`;
  const status = await getLoginBackoffStatus(key);
  if (status.manuallyLockedAt && !liftManualLock) {
    return {
      error:
        "Für dieses Konto besteht zusätzlich eine manuelle Sperre. Bitte bestätige, dass auch sie aufgehoben werden soll.",
    };
  }
  await adminResetLoginBackoff(key);
  revalidatePath("/admin");
  return { success: true as const };
}

/** Reset-Mail an die Adresse des Kontos — die Sperre bleibt. */
export async function sendLockPasswordReset(email: string) {
  await requireActionPermission("members:manage");

  const account = await prisma.authUser.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { email: true },
  });
  if (!account) return { error: "Zu dieser E-Mail gibt es kein Konto." };

  const origin = await getRequestOrigin();
  try {
    await auth.api.requestPasswordReset({
      body: {
        email: account.email,
        redirectTo: `${origin}/passwort-vergessen/einloesen`,
      },
    });
  } catch {
    return { error: "Die Reset-Mail konnte nicht verschickt werden." };
  }
  return { success: true as const };
}
