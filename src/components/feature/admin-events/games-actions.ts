"use server";

import { revalidatePath } from "next/cache";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import { insertStorageUnit } from "@/lib/ludothek/storage-unit-create";
import {
  cleanupEventUnit,
  type EventShelfDecision,
} from "@/lib/ludothek/event-unit-cleanup";

/** Legt ein Event-Regal unter der Event-Einheit an (#756), markiert mit `createdForEventId`. */
export async function createEventShelf(eventId: string, label: string) {
  await requireActionPermission("events:manage");

  const eventUnit = await prisma.storageUnit.findUnique({
    where: { eventId },
    select: { id: true, retiredAt: true },
  });
  if (!eventUnit || eventUnit.retiredAt) {
    return { error: "Dieses Event hat keine Event-Einheit." };
  }

  const result = await insertStorageUnit({
    kind: "SHELF",
    label,
    parentUnitId: eventUnit.id,
    createdForEventId: eventId,
  });
  if ("error" in result) return result;

  revalidatePath(`/admin/events/${eventId}`);
  return { success: true as const };
}

/** Räumt die Event-Einheit nach dem Event auf (#757): Event-Regale löschen oder stilllegen, Dauer-Einheiten abhängen. */
export async function cleanupEventGames(
  eventId: string,
  decisions: Record<string, EventShelfDecision>,
) {
  const { meeple } = await requireActionPermission("events:manage");

  const result = await cleanupEventUnit(eventId, {
    actorMeepleId: meeple.id,
    decisions,
  });
  if ("error" in result) return result;

  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath("/admin/einheiten");
  return { success: true as const };
}
