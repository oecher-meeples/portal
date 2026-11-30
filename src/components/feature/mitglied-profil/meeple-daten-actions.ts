"use server";

import type { ProfilePictureVisibility } from "@prisma/client";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { requireMember } from "@/lib/auth/session";
import { prisma } from "@/lib/utils/prisma";
import { revalidateMemberProfile } from "@/lib/members/revalidate-profile";
import { setMeepleLanguages } from "@/lib/members/languages";
import { resolveDisplayName } from "@/lib/members/resolve-display-name";
import { optionalHandle, optionalText } from "@/lib/utils/optional-text";

export type MeepleDatenInput = {
  /** Spitzname (#617); leer = Standardwert, fehlt = unverändert. */
  displayName?: string;
  bggUsername?: string | null;
  bgaUsername?: string | null;
  telegramHandle?: string | null;
  signalHandle?: string | null;
  discordHandle?: string | null;
  address?: string | null;
  shareAddress?: boolean;
  doorbellNote?: string | null;
  /** Gesprochene Sprachen (#717); fehlt = unverändert. */
  languages?: string[];
};

/** Serverseitige Prüfung: der Meeple selbst oder `members:manage` (#382) —
 * niemals einem client-übergebenen `meepleId` blind vertrauen. */
async function assertMayEdit(meepleId: string) {
  const session = await requireMember();
  if (session.meeple.id === meepleId) return;
  await requireActionPermission("members:manage");
}

/** Direktes Speichern, kein Änderungsantrag (#382 — anders als der
 * Stammdaten-Bereich, #380): diese Felder sind freiwillige, nicht
 * DSGVO-kritische Angaben für andere Meeple, keine Vereins-Stammdaten. */
export async function updateMeepleDaten(
  meepleId: string,
  input: MeepleDatenInput,
) {
  await assertMayEdit(meepleId);

  if (input.languages) {
    const languageResult = await setMeepleLanguages(meepleId, input.languages);
    if ("error" in languageResult) return languageResult;
  }

  let displayName: string | undefined;
  if (input.displayName !== undefined) {
    const resolved = await resolveDisplayName(meepleId, input.displayName);
    if ("error" in resolved) return resolved;
    displayName = resolved.value;
  }

  await prisma.meeple.update({
    where: { id: meepleId },
    data: {
      displayName,
      bggUsername: optionalText(input.bggUsername),
      bgaUsername: optionalText(input.bgaUsername),
      telegramHandle: optionalHandle(input.telegramHandle),
      signalHandle: optionalHandle(input.signalHandle),
      discordHandle: optionalHandle(input.discordHandle),
      address: optionalText(input.address),
      shareAddress: input.shareAddress ?? false,
      doorbellNote: optionalText(input.doorbellNote),
    },
  });

  await revalidateMemberProfile({ meepleId: meepleId });
  return { success: true as const };
}

/** Sichtbarkeit der freiwilligen Meeple-Angaben (Live-Review F2) — eigene
 * Action analog `updateMeepleProfilePictureVisibility` (#389): sofort
 * gespeichert beim Ändern der Kopfzeilen-Auswahl, nicht erst beim
 * "Speichern" des restlichen Formulars. */
export async function updateMeepleDatenVisibility(
  meepleId: string,
  visibility: ProfilePictureVisibility,
) {
  await assertMayEdit(meepleId);

  await prisma.meeple.update({
    where: { id: meepleId },
    data: { meepleDatenVisibility: visibility },
  });

  await revalidateMemberProfile({ meepleId: meepleId });
  return { success: true as const };
}
