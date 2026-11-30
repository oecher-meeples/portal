"use server";

import { revalidatePath } from "next/cache";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { actionErrorMessage } from "@/lib/utils/action-result";
import {
  linkGuestToMeeple as linkGuestToMeepleRecord,
  type GuestLinkResolution,
} from "@/lib/events/guest-link";

/** Ersetzt einen Helfer-Gast durch ein Meeple mit Login (#821). Liefert bei
 * Buchungs-Konflikten `conflicts` statt zu verknüpfen. */
export async function linkGuestToMeeple(
  eventId: string,
  guestId: string,
  meepleId: string,
  resolution?: GuestLinkResolution,
) {
  await requireActionPermission("events:manage");

  try {
    const result = await linkGuestToMeepleRecord(guestId, meepleId, resolution);
    if ("conflicts" in result) return result;
    // Der Gast war global — auch andere Event-Seiten zeigen ihn nicht mehr.
    revalidatePath("/admin/events", "layout");
    revalidatePath(`/admin/events/${eventId}`);
    return { success: true as const };
  } catch (error) {
    return { error: actionErrorMessage(error) };
  }
}
