import type { PermissionKey } from "@/lib/auth/permission-keys";
import { hasPermissionInCurrentView } from "@/lib/auth/session";
import { hasEventRoleGrantedPermission } from "@/lib/events/event-rights";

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
