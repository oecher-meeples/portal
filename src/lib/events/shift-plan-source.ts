import type { Prisma } from "@prisma/client";
import type { prisma } from "@/lib/utils/prisma";
import { helperDisplayName, helperKey } from "@/lib/events/helper-identity";
import { effectiveShiftCapacity } from "@/lib/events/shift-capacity";
import { buildExportDays } from "@/lib/events/shift-plan-export";

/** Alles, was PDF-Export (#697) und Webansicht (#1032) vom Event brauchen. */
export const SHIFT_PLAN_EVENT_SELECT = {
  title: true,
  days: {
    orderBy: { date: "asc" },
    select: { id: true, date: true },
  },
  shifts: {
    select: {
      dayId: true,
      roleId: true,
      capacity: true,
      targetStartsAt: true,
      targetEndsAt: true,
      role: { select: { name: true, hasShifts: true } },
      bookings: {
        select: {
          meepleId: true,
          guestId: true,
          startsAt: true,
          endsAt: true,
          slotIndex: true,
          confirmedAt: true,
          meeple: {
            select: {
              displayName: true,
              profilePictureUrl: true,
              profilePictureVisibility: true,
            },
          },
          guest: { select: { name: true } },
        },
      },
    },
  },
} as const;

/** Ergebnistyp über den erweiterten Client: `profilePictureUrl` ist dort ein
 * berechnetes Feld. */
export type ShiftPlanEvent = Prisma.Result<
  typeof prisma.event,
  { select: typeof SHIFT_PLAN_EVENT_SELECT },
  "findUniqueOrThrow"
>;

/** Seitenmodell der gewählten Tage aus den geladenen Event-Daten.
 * `markUnconfirmed` kennzeichnet offene Zuweisungen (nur Webansicht — das PDF
 * unterscheidet den Status nicht). */
export function buildShiftPlanDays(
  days: ShiftPlanEvent["days"],
  shifts: ShiftPlanEvent["shifts"],
  { markUnconfirmed = false }: { markUnconfirmed?: boolean } = {},
) {
  return buildExportDays(
    days,
    shifts.map((shift) => ({
      dayId: shift.dayId,
      roleId: shift.roleId,
      roleName: shift.role.name,
      capacity: effectiveShiftCapacity(shift),
      targetStartsAt: shift.targetStartsAt,
      targetEndsAt: shift.targetEndsAt,
    })),
    shifts.flatMap((shift) =>
      shift.bookings.map((booking) => ({
        dayId: shift.dayId,
        roleId: shift.roleId,
        helperId: helperKey(booking),
        name: helperDisplayName(
          booking,
          booking.meeple?.displayName ?? booking.guest?.name ?? "",
        ),
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
        slotIndex: booking.slotIndex,
        ...(markUnconfirmed && { unconfirmed: booking.confirmedAt === null }),
      })),
    ),
  );
}
