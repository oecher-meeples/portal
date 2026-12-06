import { revalidatePath } from "next/cache";
import { requireActionPermission } from "@/lib/auth/action-guards";

/** Verleih-Aktionen (#840): `event:games` dauerhaft oder über eine Helferrolle,
 * zusätzlich `event:operate` während eines Events mit Vereinsspielen. */
export function requireEventLoanAccess(eventId?: string) {
  return requireActionPermission("event:games", {
    eventRole: { eventId },
    eventOperate: { eventId },
  });
}

export function revalidateEventLoanViews() {
  revalidatePath("/event-ausleihe");
  revalidatePath("/ludothek", "layout");
}
