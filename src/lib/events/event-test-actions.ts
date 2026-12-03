"use server";

import { cookies } from "next/headers";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import { getEventTestState } from "@/lib/events/event-test-server";
import {
  EVENT_TEST_COOKIE,
  EVENT_TEST_MAX_AGE_SECONDS,
} from "@/lib/events/event-test-flag";
import { revalidatePath } from "next/cache";

/**
 * Schalter „Event-Test“ (#742): nur für Admins, auf der Event-Detailseite.
 * Ein: das Event (auch Entwurf) gilt in diesem Browser als laufend — es läuft
 * immer nur ein Test, ein anderer aktiver Test muss erst beendet werden. Aus:
 * Cookie weg. Liefert die Event-Id, damit der Client `localStorage` spiegelt.
 * Kein Rechte-Bypass.
 */
export async function setEventTestAction(
  on: boolean,
  eventId: string,
): Promise<{ eventId: string | null } | { error: string }> {
  await requireActionPermission("admin:access");
  const store = await cookies();

  if (!on) {
    store.delete(EVENT_TEST_COOKIE);
    revalidatePath("/", "layout");
    return { eventId: null };
  }

  const state = await getEventTestState();
  if (state.kind === "active" && state.eventId !== eventId) {
    return {
      error: `Der Event-Test für „${state.title}“ läuft noch — beende ihn zuerst.`,
    };
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true },
  });
  if (!event) return { error: "Event nicht gefunden." };

  store.set(EVENT_TEST_COOKIE, event.id, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: EVENT_TEST_MAX_AGE_SECONDS,
  });
  revalidatePath("/", "layout");
  return { eventId: event.id };
}
