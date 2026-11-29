"use server";

import { revalidatePath } from "next/cache";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import { insertStorageUnit } from "@/lib/ludothek/storage-unit-create";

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
