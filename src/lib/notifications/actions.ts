"use server";

import { revalidatePath } from "next/cache";
import { actionPermissionDenied } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import { AUTOMATED_NOTIFICATIONS } from "@/lib/notifications/registry";
import { findUnknownPlaceholders } from "@/lib/notifications/automated-overrides";
import { TYPE_TO_DB, CLOSEABLE_TO_DB } from "@/lib/notifications/queries";
import type {
  NotificationCloseable,
  NotificationType,
} from "@/lib/notifications/types";

function revalidateNotificationPaths() {
  // #339: Banner/Glocke laufen über AppShell, betrifft also jede Seite.
  revalidatePath("/", "layout");
  revalidatePath("/admin/notifications");
}

export type ManualNotificationInput = {
  name: string;
  type: NotificationType;
  audienceRoleIds: string[];
  closeable: NotificationCloseable;
  message: string;
};

export async function createManualNotification(input: ManualNotificationInput) {
  const forbidden = await actionPermissionDenied("notifications:manage");
  if (forbidden) return forbidden;

  await prisma.systemNotification.create({
    data: {
      name: input.name,
      type: TYPE_TO_DB[input.type],
      audienceRoleIds: input.audienceRoleIds,
      closeable: CLOSEABLE_TO_DB[input.closeable],
      message: input.message,
    },
  });

  revalidateNotificationPaths();
  return { success: true as const };
}

export async function setManualNotificationActive(
  id: string,
  isActive: boolean,
) {
  const forbidden = await actionPermissionDenied("notifications:manage");
  if (forbidden) return forbidden;

  await prisma.systemNotification.update({ where: { id }, data: { isActive } });

  revalidateNotificationPaths();
  return { success: true as const };
}

export async function deleteManualNotification(id: string) {
  const forbidden = await actionPermissionDenied("notifications:manage");
  if (forbidden) return forbidden;

  await prisma.systemNotification.delete({ where: { id } });

  revalidateNotificationPaths();
  return { success: true as const };
}

/** Deaktiviert/reaktiviert eine automatisierte Notification (#339) — der
 * Code (Registry-Eintrag) bleibt dabei unverändert, nur das persistierte
 * Flag entscheidet, ob sie trotz erfüllter Auslösebedingung angezeigt wird. */
export async function setAutomatedNotificationDisabled(
  name: string,
  disabled: boolean,
) {
  const forbidden = await actionPermissionDenied("notifications:manage");
  if (forbidden) return forbidden;
  if (!AUTOMATED_NOTIFICATIONS.some((definition) => definition.name === name)) {
    return { error: "Unbekannte automatisierte Notification." };
  }

  if (disabled) {
    await prisma.automatedNotificationDisable.upsert({
      where: { name },
      create: { name },
      update: {},
    });
  } else {
    await prisma.automatedNotificationDisable.deleteMany({ where: { name } });
  }

  revalidateNotificationPaths();
  return { success: true as const };
}

export type AutomatedNotificationEditInput = {
  displayName: string;
  description: string;
  message: string;
  /** `null` = Zielgruppe aus dem Code; sonst Rollen (leer = alle). */
  audienceRoleIds: string[] | null;
};

/** Überschreibt Name, Beschreibung, Text und Zielgruppe einer automatisierten
 * Notification (#778). Die Auslösebedingung bleibt im Code. Felder, die dem
 * Code-Default entsprechen, werden als „nicht überschrieben“ gespeichert. */
export async function updateAutomatedNotification(
  name: string,
  input: AutomatedNotificationEditInput,
) {
  const forbidden = await actionPermissionDenied("notifications:manage");
  if (forbidden) return forbidden;
  const definition = AUTOMATED_NOTIFICATIONS.find((d) => d.name === name);
  if (!definition) return { error: "Unbekannte automatisierte Notification." };

  const displayName = input.displayName.trim();
  const description = input.description.trim();
  const message = input.message.trim();
  if (!displayName || !description || !message) {
    return { error: "Name, Beschreibung und Text dürfen nicht leer sein." };
  }
  const unknown = findUnknownPlaceholders(
    message,
    Object.keys(definition.placeholders),
  );
  if (unknown.length > 0) {
    return {
      error: `Unbekannter Platzhalter: ${unknown.map((key) => `{${key}}`).join(", ")}.`,
    };
  }

  const data = {
    displayName: displayName === definition.label ? null : displayName,
    description: description === definition.description ? null : description,
    message: message === definition.defaultMessage ? null : message,
    audienceOverridden: input.audienceRoleIds !== null,
    audienceRoleIds: input.audienceRoleIds ?? [],
  };
  await prisma.automatedNotificationOverride.upsert({
    where: { name },
    create: { name, ...data },
    update: data,
  });

  revalidateNotificationPaths();
  return { success: true as const };
}

/** Zurück auf die Standardwerte aus dem Code (#778). */
export async function resetAutomatedNotification(name: string) {
  const forbidden = await actionPermissionDenied("notifications:manage");
  if (forbidden) return forbidden;

  await prisma.automatedNotificationOverride.deleteMany({ where: { name } });

  revalidateNotificationPaths();
  return { success: true as const };
}
