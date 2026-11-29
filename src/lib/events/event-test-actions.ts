"use server";

import { cookies } from "next/headers";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { listRecentEvents } from "@/lib/events/event-selection";
import {
  EVENT_TEST_COOKIE,
  EVENT_TEST_MAX_AGE_SECONDS,
} from "@/lib/events/event-test-flag";
import { revalidatePath } from "next/cache";

/**
 * Schalter „Event-Test“ (#742): nur für Admins. Ein: das neueste Event (ohne
 * Entwurf) gilt in diesem Browser als laufend. Aus: Cookie weg. Liefert die
 * Event-Id, damit der Client `localStorage` spiegelt. Kein Rechte-Bypass.
 */
export async function setEventTestAction(
  on: boolean,
): Promise<{ eventId: string | null } | { error: string }> {
  await requireActionPermission("admin:access");
  const store = await cookies();

  if (!on) {
    store.delete(EVENT_TEST_COOKIE);
    revalidatePath("/", "layout");
    return { eventId: null };
  }

  const [latest] = await listRecentEvents(1);
  if (!latest) return { error: "Es gibt noch kein Event zum Testen." };

  store.set(EVENT_TEST_COOKIE, latest.id, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: EVENT_TEST_MAX_AGE_SECONDS,
  });
  revalidatePath("/", "layout");
  return { eventId: latest.id };
}
