import { prisma } from "@/lib/utils/prisma";
import { isHelperPhaseAtLeast } from "@/lib/events/helper-phase";
import { helperAvailabilityBounds } from "@/lib/events/helfer-days";
import { formatTimePlain } from "@/lib/utils/format";
import { AVAILABILITY_COMMENT_MAX_LENGTH } from "@/lib/events/helper-availability-comment";

export type HelperAvailabilityActionResult =
  { error: string } | { success: true };

/**
 * A Meeple's offer to help on one Event-Tag (#156) — window plus the roles
 * it would take, distinct from the admin-side ShiftBooking time-block
 * assignment (Schichtplan-Editor, #157 ff.). One row per (meeple, day):
 * resubmitting replaces the previous offer instead of adding a second one.
 * Does not check permissions — that is the caller's job.
 */
export async function setHelperAvailability({
  meepleId,
  dayId,
  startsAt,
  endsAt,
  roleIds,
  comment,
}: {
  meepleId: string;
  dayId: string;
  startsAt: Date;
  endsAt: Date;
  roleIds: string[];
  /** `undefined` lässt einen bestehenden Kommentar unangetastet. */
  comment?: string | null;
}): Promise<HelperAvailabilityActionResult> {
  if (!startsAt || !endsAt) {
    return { error: "Bitte Beginn und Ende der Verfügbarkeit angeben." };
  }
  if (endsAt <= startsAt) {
    return { error: "Das Ende muss nach dem Beginn liegen." };
  }
  if (roleIds.length === 0) {
    return { error: "Bitte mindestens eine Rolle auswählen." };
  }

  const trimmedComment = comment?.trim();
  if (
    trimmedComment &&
    trimmedComment.length > AVAILABILITY_COMMENT_MAX_LENGTH
  ) {
    return {
      error: `Der Kommentar darf höchstens ${AVAILABILITY_COMMENT_MAX_LENGTH} Zeichen lang sein.`,
    };
  }
  const commentData =
    comment === undefined ? {} : { comment: trimmedComment || null };

  const day = await prisma.eventDay.findUnique({
    where: { id: dayId },
    select: {
      event: { select: { visibility: true, helperPhase: true } },
      date: true,
      startsAt: true,
      endsAt: true,
      shifts: { select: { targetStartsAt: true, targetEndsAt: true } },
    },
  });
  if (!day) {
    return { error: "Tag nicht gefunden." };
  }
  // Verfügbarkeit melden gibt es erst ab "Helfer gesucht" (#676) — auch bei
  // einem Entwurf-Event, siehe findUpcomingEventsVisibleToMembers.
  if (!isHelperPhaseAtLeast(day.event.helperPhase, "SEEKING")) {
    return {
      error: "Für dieses Event ist die Helferplanung noch nicht freigegeben.",
    };
  }

  // #932: nur innerhalb der Öffnungszeit ±1 h meldbar (ohne Öffnungszeit
  // gelten die Schichtzeiten, #674); Tage ohne beides haben keine Grenze.
  const bounds = helperAvailabilityBounds(day, day.shifts);
  if (bounds && (startsAt < bounds.start || endsAt > bounds.end)) {
    const what =
      bounds.source === "opening"
        ? "der Öffnungszeit des Tages (±1 h für Auf- und Abbau)"
        : "den Schichtzeiten des Tages";
    return {
      error: `Die Verfügbarkeit muss innerhalb von ${what} liegen (${formatTimePlain(bounds.start)}–${formatTimePlain(bounds.end)}).`,
    };
  }

  await prisma.helperAvailability.upsert({
    where: { meepleId_dayId: { meepleId, dayId } },
    create: {
      meepleId,
      dayId,
      startsAt,
      endsAt,
      ...commentData,
      roles: { create: roleIds.map((roleId) => ({ roleId })) },
    },
    update: {
      startsAt,
      endsAt,
      ...commentData,
      roles: {
        deleteMany: {},
        create: roleIds.map((roleId) => ({ roleId })),
      },
    },
  });

  return { success: true };
}

/** Does not check permissions — that is the caller's job. */
export async function clearHelperAvailability(
  meepleId: string,
  dayId: string,
): Promise<HelperAvailabilityActionResult> {
  await prisma.helperAvailability.deleteMany({ where: { meepleId, dayId } });
  return { success: true };
}
