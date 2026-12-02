"use server";

import { revalidatePath } from "next/cache";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import { DEFAULT_LIST_ROLE_TARGET } from "@/lib/events/shift-capacity";
import { shiftBoundsError, shiftBoundsFor } from "@/lib/events/shift-bounds";

export type ShiftInput = {
  roleId: string;
  dayId: string;
  targetStartsAt: Date;
  targetEndsAt: Date;
  capacity: number;
};

function validateShiftInput(input: ShiftInput) {
  if (!input.targetStartsAt || !input.targetEndsAt) {
    return "Bitte Beginn und Ende des Ziel-Zeitraums angeben.";
  }
  if (input.targetEndsAt <= input.targetStartsAt) {
    return "Das Ende muss nach dem Beginn liegen.";
  }
  if (!Number.isInteger(input.capacity) || input.capacity < 0) {
    return "Die Kapazität muss mindestens 1 sein.";
  }
  return null;
}

/** Zeiten außerhalb der Öffnungszeit ±1 h des Tages werden abgelehnt (#920). */
async function validateShiftBounds(input: ShiftInput): Promise<string | null> {
  const day = await prisma.eventDay.findUnique({
    where: { id: input.dayId },
    select: { date: true, startsAt: true, endsAt: true },
  });
  if (!day) return "Tag nicht gefunden.";
  return shiftBoundsError(
    shiftBoundsFor(day),
    input.targetStartsAt,
    input.targetEndsAt,
  );
}

/** Listen-Rollen (`hasShifts = false`, #697) speichern in `capacity` ihren
 * Zielwert (#913, Standard 15, rein visuell — keine Buchungsgrenze), alle
 * anderen mindestens 1 Stelle. */
async function resolveCapacity(
  roleId: string,
  capacity: number,
): Promise<{ capacity: number } | { error: string }> {
  const role = await prisma.helperRole.findUnique({
    where: { id: roleId },
    select: { hasShifts: true },
  });
  if (role && !role.hasShifts) {
    return {
      capacity: capacity >= 1 ? capacity : DEFAULT_LIST_ROLE_TARGET,
    };
  }
  if (capacity < 1) return { error: "Die Kapazität muss mindestens 1 sein." };
  return { capacity };
}

export async function createShift(eventId: string, input: ShiftInput) {
  await requireActionPermission("events:manage");

  const validationError =
    validateShiftInput(input) ?? (await validateShiftBounds(input));
  if (validationError) {
    return { error: validationError };
  }
  const resolved = await resolveCapacity(input.roleId, input.capacity);
  if ("error" in resolved) return resolved;

  const shift = await prisma.shift.create({
    data: {
      eventId,
      dayId: input.dayId,
      roleId: input.roleId,
      targetStartsAt: input.targetStartsAt,
      targetEndsAt: input.targetEndsAt,
      capacity: resolved.capacity,
    },
  });

  revalidatePath(`/admin/events/${eventId}`);
  return { success: true as const, id: shift.id };
}

export async function updateShift(shiftId: string, input: ShiftInput) {
  await requireActionPermission("events:manage");

  const validationError =
    validateShiftInput(input) ?? (await validateShiftBounds(input));
  if (validationError) {
    return { error: validationError };
  }
  const resolved = await resolveCapacity(input.roleId, input.capacity);
  if ("error" in resolved) return resolved;

  const shift = await prisma.shift.update({
    where: { id: shiftId },
    data: {
      dayId: input.dayId,
      roleId: input.roleId,
      targetStartsAt: input.targetStartsAt,
      targetEndsAt: input.targetEndsAt,
      capacity: resolved.capacity,
    },
  });

  revalidatePath(`/admin/events/${shift.eventId}`);
  return { success: true as const };
}

/** Löscht die Schicht mitsamt ihren Zuweisungen — `ShiftBooking.shiftId` hat
 * `onDelete: Cascade`, ein vorheriger Block "erst Buchungen entfernen" hatte
 * Löschen belegter Schichten faktisch unmöglich gemacht (Bugreport). Die
 * Bestätigungsabfrage vor dem Klick ist die einzige Absicherung. */
export async function deleteShift(shiftId: string) {
  await requireActionPermission("events:manage");

  const shift = await prisma.shift.delete({ where: { id: shiftId } });

  revalidatePath(`/admin/events/${shift.eventId}`);
  return { success: true as const };
}

/** Tag×Rolle-Matrix (#693): legt die per Häkchen neu gewählten Schichten an
 * und löscht die abgewählten (samt Zuweisungen, wie `deleteShift`) in einer
 * Transaktion. Die Zeiten kommen vom Client (Öffnungszeiten des Tages bzw.
 * Fallback, `defaultRangeForDay`), die Stellenzahl startet bei 1. */
export async function applyShiftMatrix(
  eventId: string,
  changes: {
    add: Omit<ShiftInput, "capacity">[];
    removeShiftIds: string[];
  },
) {
  await requireActionPermission("events:manage");

  const listRoles = await prisma.helperRole.findMany({
    where: { hasShifts: false },
    select: { id: true },
  });
  const listRoleIds = new Set(listRoles.map((role) => role.id));
  const data = changes.add.map((entry) => ({
    ...entry,
    eventId,
    capacity: listRoleIds.has(entry.roleId) ? DEFAULT_LIST_ROLE_TARGET : 1,
  }));
  for (const entry of data) {
    const validationError = validateShiftInput(entry);
    if (validationError) return { error: validationError };
  }

  await prisma.$transaction([
    prisma.shift.deleteMany({
      where: { id: { in: changes.removeShiftIds }, eventId },
    }),
    prisma.shift.createMany({ data }),
  ]);

  revalidatePath(`/admin/events/${eventId}`);
  return { success: true as const };
}
