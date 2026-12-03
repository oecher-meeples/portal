import {
  EVENT_KEY_PREFIX,
  isEventPermissionKey,
} from "@/lib/events/event-permission-scope";
import { hasPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/utils/prisma";
import { PERMISSIONS, type PermissionKey } from "@/lib/auth/permission-keys";

/**
 * Event-Rechte über die Helferrolle (#739, ADR-0018): `event:*` gilt für die
 * **ganze Eventdauer** (`startsAt`–`endsAt`), sobald das Meeple eine
 * `ShiftBooking` in einer Rolle mit passendem `grantsPermissionKey` für dieses
 * Event hat — nicht nur im gebuchten Zeitblock. Kasse/Flohmarkt bleibt
 * blockgebunden (`hasRoleGrantedPermission`, ADR-0006/0012).
 */
function runningEventWhere(now: Date) {
  return {
    startsAt: { lte: now },
    OR: [{ endsAt: null }, { endsAt: { gte: now } }],
  };
}

/** Laufende, veröffentlichte Events mit „Vereinsspiele dabei“ (#840) — bei `eventId` genau dieses. */
function runningClubGamesEventWhere(now: Date, eventId?: string) {
  return {
    ...runningEventWhere(now),
    hasClubGames: true,
    visibility: { not: "DRAFT" as const },
    ...(eventId ? { id: eventId } : {}),
  };
}

export function listRunningClubGamesEvents(now: Date = new Date()) {
  return prisma.event.findMany({
    where: runningClubGamesEventWhere(now),
    orderBy: { startsAt: "desc" },
    select: { id: true, title: true, startsAt: true, endsAt: true },
  });
}

/**
 * `event:operate` (#840): jedes Mitglied mit dieser Permission darf den
 * Verleih des Event-Betriebs bedienen, solange ein Event mit Vereinsspielen
 * läuft (alle Eventtage, nicht nur Öffnungszeiten). Ersetzt nur
 * `event:games`-Verleih-Aktionen, nie „Spiele bewegen“ oder Auswertung.
 */
export async function hasEventOperateAccess(
  userId: string,
  eventId?: string,
  now: Date = new Date(),
): Promise<boolean> {
  if (!(await hasPermission(userId, "event:operate"))) return false;
  const event = await prisma.event.findFirst({
    where: runningClubGamesEventWhere(now, eventId),
    select: { id: true },
  });
  return event !== null;
}

/** Hat das Meeple eine passende Buchung für ein gerade laufendes Event (bei `eventId`: genau dieses)? */
export async function hasEventRoleGrantedPermission(
  meepleId: string,
  permissionKey: PermissionKey,
  eventId?: string,
  now: Date = new Date(),
): Promise<boolean> {
  if (!isEventPermissionKey(permissionKey)) return false;
  const booking = await prisma.shiftBooking.findFirst({
    where: {
      meepleId,
      shift: {
        ...(eventId ? { eventId } : {}),
        event: runningEventWhere(now),
        role: { grantsPermissionKey: permissionKey },
      },
    },
    select: { id: true },
  });
  return booking !== null;
}

/** Alle `event:*`-Rechte, die das Meeple gerade über eine Helferrolle hat — für die Navigation. */
export async function listEventRoleGrantedKeys(
  meepleId: string,
  now: Date = new Date(),
): Promise<PermissionKey[]> {
  const bookings = await prisma.shiftBooking.findMany({
    where: {
      meepleId,
      shift: {
        event: runningEventWhere(now),
        role: { grantsPermissionKey: { startsWith: EVENT_KEY_PREFIX } },
      },
    },
    select: {
      shift: { select: { role: { select: { grantsPermissionKey: true } } } },
    },
  });
  const keys = new Set<PermissionKey>();
  for (const { shift } of bookings) {
    const key = shift.role.grantsPermissionKey;
    const known = PERMISSIONS.find((permission) => permission.key === key);
    if (known) keys.add(known.key);
  }
  return [...keys];
}

/**
 * Wie `hasEventPermission`, aber ohne Session-Ansicht — für Hintergrundprüfungen
 * (z. B. Erinnerungen), die nur die Meeple-Id kennen: dauerhafte Permission
 * über den verknüpften Account **oder** Helfer-Gewährung für dieses Event.
 */
export async function hasEventPermissionForMeeple(
  meepleId: string,
  permissionKey: PermissionKey,
  eventId?: string,
  now: Date = new Date(),
): Promise<boolean> {
  const meeple = await prisma.meeple.findUnique({
    where: { id: meepleId },
    select: { neonAuthUserId: true },
  });
  if (
    meeple?.neonAuthUserId &&
    (await hasPermission(meeple.neonAuthUserId, permissionKey))
  ) {
    return true;
  }
  return hasEventRoleGrantedPermission(meepleId, permissionKey, eventId, now);
}
