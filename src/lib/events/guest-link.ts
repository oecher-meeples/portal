import { prisma } from "@/lib/utils/prisma";
import { UserFacingError } from "@/lib/utils/action-result";
import { effectiveShiftCapacity } from "@/lib/events/shift-capacity";

/** Eine Buchung des Gastes, die mit Buchungen des Meeples kollidiert (#821). */
export type GuestLinkConflict = {
  guestBookingId: string;
  meepleBookingIds: string[];
  roleName: string;
  startsAt: string;
  endsAt: string;
};

export type GuestLinkResolution =
  "delete-guest-bookings" | "delete-meeple-bookings";

export type GuestLinkResult =
  { linked: true } | { conflicts: GuestLinkConflict[] };

type BookingWithShift = {
  id: string;
  shiftId: string;
  startsAt: Date;
  endsAt: Date;
  shift: { capacity: number; role: { name: string; hasShifts: boolean } };
};

const bookingInclude = {
  shift: {
    select: {
      capacity: true,
      role: { select: { name: true, hasShifts: true } },
    },
  },
} as const;

function findConflicts(
  guestBookings: BookingWithShift[],
  meepleBookings: BookingWithShift[],
): GuestLinkConflict[] {
  const conflicts: GuestLinkConflict[] = [];
  for (const guestBooking of guestBookings) {
    const isFiller = effectiveShiftCapacity(guestBooking.shift) === 0;
    const clashing = meepleBookings.filter((meepleBooking) => {
      // Füller (Rollen ohne Schichtplanung): nur dieselbe Schicht doppelt;
      // sonst zählt die zeitliche Überschneidung mit Schichtplan-Buchungen.
      if (isFiller) return meepleBooking.shiftId === guestBooking.shiftId;
      return (
        effectiveShiftCapacity(meepleBooking.shift) > 0 &&
        meepleBooking.startsAt < guestBooking.endsAt &&
        meepleBooking.endsAt > guestBooking.startsAt
      );
    });
    if (clashing.length > 0) {
      conflicts.push({
        guestBookingId: guestBooking.id,
        meepleBookingIds: clashing.map((booking) => booking.id),
        roleName: guestBooking.shift.role.name,
        startsAt: guestBooking.startsAt.toISOString(),
        endsAt: guestBooking.endsAt.toISOString(),
      });
    }
  }
  return conflicts;
}

/**
 * Ersetzt einen Helfer-Gast durch ein Meeple mit Login (#821): Verfügbarkeiten
 * und Schichtbuchungen des Gastes gehen aufs Meeple, danach wird der Gast
 * gelöscht — global über alle Events. Hat das Meeple am selben Tag schon eine
 * Meldung, bleibt sie bestehen und die des Gastes entfällt. Kollidierende
 * Buchungen brechen das Verknüpfen ab (`conflicts`), außer `resolution`
 * entscheidet, welche Seite gelöscht wird. Does not check permissions.
 */
export async function linkGuestToMeeple(
  guestId: string,
  meepleId: string,
  resolution?: GuestLinkResolution,
): Promise<GuestLinkResult> {
  return prisma.$transaction(async (tx) => {
    const [guest, meeple] = await Promise.all([
      tx.guest.findUnique({ where: { id: guestId }, select: { id: true } }),
      tx.meeple.findUnique({
        where: { id: meepleId },
        select: { neonAuthUserId: true, anonymizedAt: true },
      }),
    ]);
    if (!guest) throw new UserFacingError("Helfer nicht gefunden.");
    if (!meeple || !meeple.neonAuthUserId || meeple.anonymizedAt) {
      throw new UserFacingError("Das Meeple hat keinen Portalzugang.");
    }

    const [guestBookings, meepleBookings] = await Promise.all([
      tx.shiftBooking.findMany({
        where: { guestId },
        include: bookingInclude,
      }),
      tx.shiftBooking.findMany({
        where: { meepleId },
        include: bookingInclude,
      }),
    ]);
    const conflicts = findConflicts(guestBookings, meepleBookings);
    if (conflicts.length > 0) {
      if (!resolution) return { conflicts };
      const ids =
        resolution === "delete-guest-bookings"
          ? conflicts.map((conflict) => conflict.guestBookingId)
          : [...new Set(conflicts.flatMap((c) => c.meepleBookingIds))];
      await tx.shiftBooking.deleteMany({ where: { id: { in: ids } } });
    }

    const meepleDays = new Set(
      (
        await tx.helperAvailability.findMany({
          where: { meepleId },
          select: { dayId: true },
        })
      ).map((availability) => availability.dayId),
    );
    const guestAvailabilities = await tx.helperAvailability.findMany({
      where: { guestId },
      select: { id: true, dayId: true },
    });
    const dropIds = guestAvailabilities
      .filter((availability) => meepleDays.has(availability.dayId))
      .map((availability) => availability.id);
    await tx.helperAvailability.deleteMany({ where: { id: { in: dropIds } } });
    await tx.helperAvailability.updateMany({
      where: { guestId },
      data: { meepleId, guestId: null },
    });
    await tx.shiftBooking.updateMany({
      where: { guestId },
      data: { meepleId, guestId: null },
    });
    await tx.guest.delete({ where: { id: guestId } });

    return { linked: true as const };
  });
}
