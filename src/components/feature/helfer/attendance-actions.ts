"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/utils/prisma";
import { requireMeeple } from "@/lib/members/meeples";
import { findActionActor } from "@/lib/auth/action-guards";

/** Anmelden braucht `event:explainer` — dauerhaft oder über eine Helferrolle für dieses Event (#740, #739). Abmelden bleibt immer erlaubt. */
export async function markAttending(eventId: string) {
  const actor = await findActionActor("event:explainer", {
    eventRole: { eventId },
  });
  if (!actor) {
    return {
      error: "Dir fehlt das Recht, dich als Erklärbär anzumelden.",
    };
  }
  const meeple = actor.meeple;

  const hasExplainerGame = await prisma.explainerGame.count({
    where: { meepleId: meeple.id },
  });
  if (hasExplainerGame === 0) {
    return {
      error:
        "Nur Erklärbären mit mindestens einem Spiel im Profil können sich anmelden.",
    };
  }

  await prisma.explainerAttendance.upsert({
    where: { eventId_meepleId: { eventId, meepleId: meeple.id } },
    update: {},
    create: { eventId, meepleId: meeple.id },
  });

  revalidatePath("/helfer");
  return { success: true as const };
}

export async function markNotAttending(eventId: string) {
  const meeple = await requireMeeple();

  await prisma.explainerAttendance.deleteMany({
    where: { eventId, meepleId: meeple.id },
  });

  revalidatePath("/helfer");
  return { success: true as const };
}
