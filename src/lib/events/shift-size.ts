import { prisma } from "@/lib/utils/prisma";
import { DEFAULT_SHIFT_SIZE_MINUTES } from "@/lib/events/shift-slots";

const SINGLETON_ID = "singleton";

/** Admin-gepflegte Schichtgröße in Minuten (#768) — legt die Singleton-Zeile
 * beim ersten Lesen mit dem Schema-Default (2 h) an. */
export async function getShiftSizeMinutes(): Promise<number> {
  const settings = await prisma.siteSettings.upsert({
    where: { id: SINGLETON_ID },
    update: {},
    create: { id: SINGLETON_ID },
  });
  return settings.shiftSizeMinutes ?? DEFAULT_SHIFT_SIZE_MINUTES;
}

export async function setShiftSizeMinutes(minutes: number): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { id: SINGLETON_ID },
    update: { shiftSizeMinutes: minutes },
    create: { id: SINGLETON_ID, shiftSizeMinutes: minutes },
  });
}
