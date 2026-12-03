import { prisma } from "@/lib/utils/prisma";
import { effectiveShiftCapacity } from "@/lib/events/shift-capacity";
import { getShiftSizeMinutes } from "@/lib/events/shift-size";
import {
  buildDayShiftBoundaries,
  isWholeShiftRange,
} from "@/lib/events/shift-slots";

/**
 * Serverseitige Gegenstelle zum Schicht-Raster des Editors (#768): eine
 * Buchung besteht aus ganzen Schichten der eingestellten Größe — keine
 * Teilschichten. Nutzt dieselbe Rasterberechnung wie Editor und Export
 * (`buildDayShiftBoundaries`). Liefert eine Fehlermeldung oder `null`.
 */
export async function validateWholeShiftBlock(
  shift: { dayId: string },
  startsAt: Date,
  endsAt: Date,
): Promise<string | null> {
  const [dayShifts, shiftSizeMinutes] = await Promise.all([
    prisma.shift.findMany({
      where: { dayId: shift.dayId },
      select: {
        capacity: true,
        targetStartsAt: true,
        targetEndsAt: true,
        role: { select: { hasShifts: true } },
      },
    }),
    getShiftSizeMinutes(),
  ]);
  if (dayShifts.length === 0) return null;

  const boundaries = buildDayShiftBoundaries(
    { date: dayShifts[0].targetStartsAt },
    dayShifts.map((dayShift) => ({
      capacity: effectiveShiftCapacity(dayShift),
      targetStartsAt: dayShift.targetStartsAt,
      targetEndsAt: dayShift.targetEndsAt,
    })),
    shiftSizeMinutes,
  );
  return isWholeShiftRange(boundaries, startsAt, endsAt)
    ? null
    : "Der Zeitblock muss aus ganzen Schichten bestehen (keine Teilschichten).";
}
