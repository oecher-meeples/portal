import type { PermissionKey } from "@/lib/auth/permission-keys";
import { hasPermissionInCurrentView } from "@/lib/auth/session";
import {
  hasEventOperateAccess,
  hasEventRoleGrantedPermission,
} from "@/lib/events/event-rights";

/**
 * Seiten-Guard für `event:*`: dauerhafte Permission (in der aktuellen Ansicht)
 * **oder** Helfer-Gewährung für ein laufendes Event. Server Actions nutzen
 * dieselbe Regel über `ActionGuardOptions.eventRole`.
 */
export async function hasEventPermission(
  who: { userId: string; meepleId: string },
  permissionKey: PermissionKey,
  eventId?: string,
): Promise<boolean> {
  if (await hasPermissionInCurrentView(who.userId, permissionKey)) return true;
  return hasEventRoleGrantedPermission(who.meepleId, permissionKey, eventId);
}

/**
 * Verleih-Zugang des Event-Betriebs (#840): `event:games` (dauerhaft/Helfer)
 * **oder** `event:operate` während eines laufenden Events mit Vereinsspielen.
 */
export async function hasEventLoanAccess(
  who: { userId: string; meepleId: string },
  eventId?: string,
): Promise<boolean> {
  return (
    (await hasEventPermission(who, "event:games", eventId)) ||
    (await hasEventOperateAccess(who.userId, eventId))
  );
}
