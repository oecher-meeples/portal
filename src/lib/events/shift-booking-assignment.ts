import { prisma } from "@/lib/utils/prisma";
import { isWithinAvailability } from "@/lib/events/booking-availability";
import { formatTimePlain } from "@/lib/utils/format";
import { effectiveShiftCapacity } from "@/lib/events/shift-capacity";
import { helperRefData } from "@/lib/events/helper-identity";
import { validateWholeShiftBlock } from "@/lib/events/shift-booking-grid";
import { planBookingMerge } from "@/lib/events/shift-booking-merge";

export type ShiftBookingAssignmentResult =
  { error: string } | { success: true };

/**
 * Assigns (`bookingId` omitted, fresh drop from the pool) or re-times
 * (`bookingId` given, resize in #160) one meeple's individual time block on
 * a Shift in the Schichtplan-Editor (#159). A meeple may hold several
 * bookings on the same Shift — e.g. a break handled by the same person
 * twice — as long as their own time blocks never overlap. Two hard
 * validations, both from the issue's AC:
 * - the block must fall entirely within the meeple's reported
 *   HelperAvailability for that day, for a role it actually chose;
 * - the block must not overlap any other ShiftBooking of the same person,
 *   on any shift or day (a person cannot be in two places at once).
 * Does not check permissions — that is the caller's job.
 */
export async function assignShiftBooking({
  shiftId,
  helperId,
  isGuest = false,
  startsAt,
  endsAt,
  bookingId,
  slotIndex,
}: {
  shiftId: string;
  /** Meeple-ID oder — mit `isGuest` — Gast-ID (#698). */
  helperId: string;
  isGuest?: boolean;
  startsAt: Date;
  endsAt: Date;
  /** Re-times this exact booking instead of creating a new one — used by
   * the resize handles on an already-assigned block. */
  bookingId?: string;
  /** Rein optische Spaltenposition innerhalb der Rollen-Spaltengruppe, per
   * Drag gesetzt (#Schichtplan-Grid-Spaltenwechsel) — undefined lässt einen
   * bestehenden Wert unangetastet, statt ihn zu löschen. */
  slotIndex?: number;
}): Promise<ShiftBookingAssignmentResult> {
  if (endsAt <= startsAt) {
    return { error: "Das Ende muss nach dem Beginn liegen." };
  }

  const shift = await prisma.shift.findUnique({
    where: { id: shiftId },
    include: { role: { select: { hasShifts: true } } },
  });
  if (!shift) {
    return { error: "Schicht nicht gefunden." };
  }

  const ref = helperRefData(helperId, isGuest);
  const availability = await prisma.helperAvailability.findFirst({
    where: { ...ref, dayId: shift.dayId },
    include: { roles: { select: { roleId: true } } },
  });
  if (
    !availability ||
    !availability.roles.some((role) => role.roleId === shift.roleId)
  ) {
    return {
      error:
        "Dieses Meeple hat sich für diese Rolle an diesem Tag nicht als verfügbar gemeldet.",
    };
  }
  if (!isWithinAvailability({ startsAt, endsAt }, availability)) {
    // Nennt die tatsächlichen Grenzen — sonst wirkt die Ablehnung
    // unerklärlich, wenn die Schicht selbst länger läuft als das, was diese
    // Person gemeldet hat (Bugreport: Schicht bis 19 Uhr, Person nur bis
    // 17:45 verfügbar).
    return {
      error: `Der Zeitblock liegt außerhalb der gemeldeten Verfügbarkeit (${formatTimePlain(availability.startsAt)}–${formatTimePlain(availability.endsAt)}).`,
    };
  }

  // Rollen ohne Schichtplanung (`capacity = 0`, "Füller") belegen die ganze
  // Verfügbarkeit, blockieren aber nichts und werden nicht blockiert:
  // andere Rollen haben immer Vorrang.
  const isFiller = effectiveShiftCapacity(shift) === 0;

  // #768: ganze Schichten, keine Teilschichten — Füller (ganze Verfügbarkeit)
  // und unverändert gebliebene Zeiten (reiner Spaltenwechsel, Altbestand)
  // sind ausgenommen.
  const existing = bookingId
    ? await prisma.shiftBooking.findUnique({
        where: { id: bookingId },
        select: { startsAt: true, endsAt: true, confirmedAt: true },
      })
    : null;
  const timesChanged =
    existing !== null &&
    existing !== undefined &&
    (existing.startsAt.getTime() !== startsAt.getTime() ||
      existing.endsAt.getTime() !== endsAt.getTime());
  if (!isFiller && (!existing || timesChanged)) {
    const gridError = await validateWholeShiftBlock(shift, startsAt, endsAt);
    if (gridError) return { error: gridError };
  }
  if (isFiller) {
    const alreadyAssigned = await prisma.shiftBooking.findFirst({
      where: {
        ...ref,
        shiftId,
        ...(bookingId ? { id: { not: bookingId } } : {}),
      },
    });
    if (alreadyAssigned) {
      return { error: "Diese Person ist dieser Rolle bereits zugewiesen." };
    }
  } else {
    const overlapping = await prisma.shiftBooking.findFirst({
      where: {
        ...ref,
        ...(bookingId ? { id: { not: bookingId } } : {}),
        shift: { role: { hasShifts: true } },
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
    });
    if (overlapping) {
      return {
        error:
          "Überschneidet sich zeitlich mit einer anderen Zuweisung dieser Person.",
      };
    }
  }

  // #972: direkt anschließende Blöcke derselben Person auf derselben Schicht
  // werden zusammengelegt (nicht bei Füllern: ganze Verfügbarkeit, ein Block).
  const neighbors = isFiller
    ? []
    : await prisma.shiftBooking.findMany({
        where: {
          ...ref,
          shiftId,
          ...(bookingId ? { id: { not: bookingId } } : {}),
          OR: [{ endsAt: startsAt }, { startsAt: endsAt }],
        },
        select: { id: true, startsAt: true, endsAt: true, confirmedAt: true },
      });
  // Neu oder zeitlich verändert: die Person hat der Zeit nicht zugestimmt
  // (#683); Gäste haben keinen Account zum Bestätigen und bleiben bestätigt.
  const placedConfirmed =
    isGuest || (existing?.confirmedAt != null && !timesChanged);
  const merge = planBookingMerge(
    { id: bookingId ?? null, startsAt, endsAt, confirmed: placedConfirmed },
    neighbors,
  );

  if (merge) {
    await prisma.$transaction([
      ...(merge.survivorId
        ? [
            prisma.shiftBooking.update({
              where: { id: merge.survivorId },
              data: {
                startsAt: merge.startsAt,
                endsAt: merge.endsAt,
                confirmedAt: merge.confirmedAt,
                ...(slotIndex !== undefined && { slotIndex }),
              },
            }),
          ]
        : [
            prisma.shiftBooking.create({
              data: {
                shiftId,
                ...ref,
                startsAt: merge.startsAt,
                endsAt: merge.endsAt,
                confirmedAt: merge.confirmedAt,
                ...(slotIndex !== undefined && { slotIndex }),
              },
            }),
          ]),
      prisma.shiftBooking.deleteMany({
        where: { id: { in: merge.deleteIds } },
      }),
    ]);
    return { success: true };
  }

  if (bookingId) {
    // Re-times an existing block. Ändert sich der Zeitraum (#683), gilt eine
    // erteilte Bestätigung nicht mehr — die Person hat einer anderen Zeit
    // zugestimmt. Ein reiner Spaltenwechsel (`slotIndex`) lässt sie bestehen.
    // Gäste haben keinen Account zum Bestätigen — sie bleiben bestätigt.
    await prisma.shiftBooking.update({
      where: { id: bookingId },
      data: {
        startsAt,
        endsAt,
        ...(timesChanged && !isGuest && { confirmedAt: null }),
        ...(slotIndex !== undefined && { slotIndex }),
      },
    });
  } else {
    await prisma.shiftBooking.create({
      data: {
        shiftId,
        ...ref,
        startsAt,
        endsAt,
        // Gäste haben keinen Account, der bestätigen könnte (#698).
        ...(isGuest && { confirmedAt: new Date() }),
        ...(slotIndex !== undefined && { slotIndex }),
      },
    });
  }

  return { success: true };
}

/** Removes one specific booking (#161 Unassign) — targets the exact block,
 * since a meeple may hold several on the same Shift. Does not check
 * permissions — that is the caller's job. */
export async function unassignShiftBooking(
  bookingId: string,
): Promise<ShiftBookingAssignmentResult> {
  await prisma.shiftBooking.deleteMany({ where: { id: bookingId } });
  return { success: true };
}
