"use server";

import { revalidatePath } from "next/cache";
import {
  actionPermissionDenied,
  requireActionPermission,
} from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import { MAX_INVITE_DAYS, MIN_INVITE_DAYS } from "@/lib/members/invites";
import { setDefaultInviteDays } from "@/lib/members/invite-settings";
import { setShiftSizeMinutes } from "@/lib/events/shift-size";
import { isValidShiftSize } from "@/lib/events/shift-slots";
import { setNewsUpcomingCount } from "@/lib/content/news-settings";
import { isValidUpcomingPreviewCount } from "@/lib/content/news-time-filter";
import {
  parseClubBankAccountInput,
  setClubBankAccount,
} from "@/lib/donations/club-bank-account";
import type { ClubBankAccountInput } from "@/lib/donations/club-bank-account-format";

export async function disconnectInstagram() {
  const denied = await actionPermissionDenied("instagram:connect");
  if (denied) return denied;

  await prisma.instagramConnection.deleteMany();
  return { success: true as const };
}

export async function updateDefaultInviteDays(days: number) {
  await requireActionPermission("invites:manage");

  if (!(days > MIN_INVITE_DAYS) || days > MAX_INVITE_DAYS) {
    return {
      error: `Die Gültigkeitsdauer muss zwischen ${MIN_INVITE_DAYS} und ${MAX_INVITE_DAYS} Tagen liegen.`,
    };
  }

  await setDefaultInviteDays(days);
  revalidatePath("/admin/einstellungen/einladungen");
  return { success: true as const };
}

export async function updateShiftSizeMinutes(minutes: number) {
  const denied = await actionPermissionDenied("events:manage");
  if (denied) return denied;

  if (!isValidShiftSize(minutes)) {
    return { error: "Ungültige Schichtgröße." };
  }

  await setShiftSizeMinutes(minutes);
  // Raster von Schichtplan-Editor und -Export hängt daran (#768).
  revalidatePath("/admin/events", "layout");
  revalidatePath("/admin/einstellungen");
  return { success: true as const };
}

/** Anzahl der Termine in „Nächste Termine“ auf /news unter „Alle“ (#979). */
export async function updateNewsUpcomingCount(count: number) {
  const denied = await actionPermissionDenied("events:manage");
  if (denied) return denied;

  if (!isValidUpcomingPreviewCount(count)) {
    return { error: "Die Anzahl muss eine ganze Zahl von 1 bis 10 sein." };
  }

  await setNewsUpcomingCount(count);
  revalidatePath("/news");
  revalidatePath("/admin/einstellungen");
  return { success: true as const };
}

/** Vereins-Bankverbindung der Spendenseite (#784) — nur mit `bank:write`
 * (Kassenwart), Prüfsumme der IBAN serverseitig. */
export async function updateClubBankAccount(input: ClubBankAccountInput) {
  const denied = await actionPermissionDenied("bank:write");
  if (denied) return denied;

  const parsed = parseClubBankAccountInput(input);
  if ("error" in parsed) return parsed;

  await setClubBankAccount(parsed.value);
  revalidatePath("/spenden");
  revalidatePath("/admin/einstellungen");
  return { success: true as const };
}
