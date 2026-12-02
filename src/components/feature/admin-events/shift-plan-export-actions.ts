"use server";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import { helperDisplayName, helperKey } from "@/lib/events/helper-identity";
import { effectiveShiftCapacity } from "@/lib/events/shift-capacity";
import { buildExportDays } from "@/lib/events/shift-plan-export";
import {
  loadRoundAvatars,
  loadTrimmedLogo,
} from "@/lib/events/shift-plan-pictures";
import { resolveVisibleProfilePictureUrl } from "@/lib/members/profile-picture-visibility";
import { renderShiftPlanPdf } from "@/lib/events/shift-plan-pdf";
import { slugify } from "@/lib/utils/slug";
import { formatTimePlain } from "@/lib/utils/format";
import {
  buildShiftPlanCsvFiles,
  selectExportDays,
} from "@/lib/events/shift-plan-csv";

/** CSV des Schichtplans für die gewählten Tage (#917): eine Datei mit allen
 * Tagen oder je Tag eine; Zeilen je Buchung (Datum/Rolle/Von/Bis/Person/Status,
 * bestätigt/offen aus `confirmedAt`), sortiert wie das Grid (Tag, Rolle,
 * Beginn). Tag-IDs fremder Events werden ignoriert. */
export async function exportShiftPlanCsv(
  eventId: string,
  { dayIds, perDay = false }: { dayIds: string[]; perDay?: boolean },
) {
  await requireActionPermission("events:manage");

  const eventDays = await prisma.eventDay.findMany({
    where: { eventId },
    orderBy: { date: "asc" },
    select: { id: true, date: true },
  });
  const days = selectExportDays(eventDays, dayIds);
  if (days.length === 0) return { error: "Bitte mindestens einen Tag wählen." };

  const bookings = await prisma.shiftBooking.findMany({
    where: { shift: { dayId: { in: days.map((day) => day.id) } } },
    orderBy: [{ shift: { role: { name: "asc" } } }, { startsAt: "asc" }],
    select: {
      startsAt: true,
      endsAt: true,
      confirmedAt: true,
      meepleId: true,
      guestId: true,
      meeple: { select: { displayName: true } },
      guest: { select: { name: true } },
      shift: { select: { dayId: true, role: { select: { name: true } } } },
    },
  });

  const dayOrder = new Map(days.map((day, index) => [day.id, index]));
  const rows = bookings
    .map((booking) => ({
      dayId: booking.shift.dayId,
      date: days.find((day) => day.id === booking.shift.dayId)!.date,
      role: booking.shift.role.name,
      from: formatTimePlain(booking.startsAt),
      to: formatTimePlain(booking.endsAt),
      person: helperDisplayName(
        booking,
        booking.meeple?.displayName ?? booking.guest?.name ?? "",
      ),
      confirmed: booking.confirmedAt !== null,
    }))
    // stabil: Tage in Event-Reihenfolge, innerhalb Rolle/Beginn wie geladen
    .sort((a, b) => dayOrder.get(a.dayId)! - dayOrder.get(b.dayId)!);

  return {
    success: true as const,
    files: buildShiftPlanCsvFiles(days, rows, perDay),
  };
}

/** Schwarzes Meeple-Symbol für die Personenzahl im PDF — fehlt die Datei,
 * fällt der Export auf „P.“ zurück. */
async function loadMeepleIcon(): Promise<Uint8Array | undefined> {
  try {
    return await readFile(
      path.join(process.cwd(), "public/icons/meeple-black-150x150.png"),
    );
  } catch {
    return undefined;
  }
}

/** Schichtplan des ganzen Events als PDF (#697) — Base64, damit es als
 * Server-Action-Ergebnis serialisierbar bleibt. Tage ohne Schichten entfallen. */
export async function exportShiftPlanPdf(
  eventId: string,
  {
    colorful = false,
    dayIds,
    pagePerDay = false,
  }: { colorful?: boolean; dayIds?: string[]; pagePerDay?: boolean } = {},
) {
  await requireActionPermission("events:manage");

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      title: true,
      days: {
        orderBy: { date: "asc" },
        select: {
          id: true,
          date: true,
        },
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
    },
  });
  if (!event) return { error: "Event wurde nicht gefunden." };

  const exportDays = buildExportDays(
    (dayIds ? selectExportDays(event.days, dayIds) : event.days).map((day) => ({
      id: day.id,
      date: day.date,
    })),
    event.shifts.map((shift) => ({
      dayId: shift.dayId,
      roleId: shift.roleId,
      roleName: shift.role.name,
      capacity: effectiveShiftCapacity(shift),
      targetStartsAt: shift.targetStartsAt,
      targetEndsAt: shift.targetEndsAt,
    })),
    event.shifts.flatMap((shift) =>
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
      })),
    ),
  );
  if (exportDays.length === 0) {
    return { error: "Es sind noch keine Schichten angelegt." };
  }

  const bytes = await renderShiftPlanPdf(exportDays, {
    pagePerDay,
    meepleIconPng: await loadMeepleIcon(),
    logoPng: await loadTrimmedLogo(),
    ...(colorful && {
      colorful: {
        pictures: await loadRoundAvatars(
          event.shifts
            .flatMap((shift) => shift.bookings)
            .flatMap((booking) => {
              const url = booking.meeple
                ? resolveVisibleProfilePictureUrl(booking.meeple, {
                    kind: "meeple",
                  })
                : null;
              return url ? [{ helperId: helperKey(booking), url }] : [];
            }),
        ),
      },
    }),
  });
  return {
    success: true as const,
    filename: `schichtplan-${slugify(event.title)}${colorful ? "-bunt" : ""}.pdf`,
    base64: Buffer.from(bytes).toString("base64"),
  };
}
