import { todayKey } from "@/lib/content/news-time-filter";
import { helperKey, isGuest } from "@/lib/events/helper-identity";
import type { ExportDay } from "@/lib/events/shift-plan-export";
import {
  buildShiftPlanDays,
  SHIFT_PLAN_EVENT_SELECT,
} from "@/lib/events/shift-plan-source";
import { resolveVisibleProfilePictureUrl } from "@/lib/members/profile-picture-visibility";
import { prisma } from "@/lib/utils/prisma";

export type ShiftPlanHelper = {
  /** `null` bei Gästen — für sie gibt es keinen Kontakt-Dialog. */
  meepleId: string | null;
  profilePictureUrl: string | null;
  isOwn: boolean;
};

export type ShiftPlanView = {
  days: ExportDay[];
  /** Je Meeple-/Gast-ID (`helperKey`). */
  helpers: Record<string, ShiftPlanHelper>;
  defaultDayId: string | null;
};

/** Vorausgewählter Tag: heute, sonst der nächste, nach dem Event der letzte.
 * Event-Tage sind reine Datumswerte (UTC-Mitternacht). */
export function pickDefaultShiftPlanDay(
  days: { dayId: string; date: Date }[],
  now: Date = new Date(),
): string | null {
  const today = todayKey(now);
  const next = days.find((day) => day.date.toISOString().slice(0, 10) >= today);
  return (next ?? days.at(-1))?.dayId ?? null;
}

/** Schichtplan eines Events zur Ansicht im Event-Betrieb (#1032). Nur für
 * eingeloggte Meeple aufrufen: Profilbilder gelten für diesen Betrachter. */
export async function loadShiftPlanView(
  eventId: string,
  viewerMeepleId: string,
  now: Date = new Date(),
): Promise<ShiftPlanView> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: SHIFT_PLAN_EVENT_SELECT,
  });
  if (!event) return { days: [], helpers: {}, defaultDayId: null };

  const helpers: Record<string, ShiftPlanHelper> = {};
  for (const booking of event.shifts.flatMap((shift) => shift.bookings)) {
    helpers[helperKey(booking)] = {
      meepleId: isGuest(booking) ? null : booking.meepleId,
      profilePictureUrl: booking.meeple
        ? resolveVisibleProfilePictureUrl(booking.meeple, { kind: "meeple" })
        : null,
      isOwn: booking.meepleId === viewerMeepleId,
    };
  }

  const days = buildShiftPlanDays(event.days, event.shifts, {
    markUnconfirmed: true,
  });
  return { days, helpers, defaultDayId: pickDefaultShiftPlanDay(days, now) };
}
