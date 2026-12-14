"use server";

import { revalidatePath } from "next/cache";
import { findActionActor } from "@/lib/auth/action-guards";
import { tagLabel, tagLabelKey } from "@/lib/ludothek/taxonomy/tags-read";
import { prisma } from "@/lib/utils/prisma";

/** Setzt den deutschen Anzeigenamen eines Tags. Leer → `null`, die Anzeige
 * fällt dann auf den BGG-Namen zurück. Name, Typ und BGG-ID bleiben fix. */
export async function updateTagDisplayName(id: string, displayName: string) {
  const user = (await findActionActor("games:manage"))?.user;
  if (!user) return { error: "Keine Berechtigung." };

  const tag = await prisma.tag.findUnique({ where: { id } });
  if (!tag) return { error: "Eintrag nicht gefunden." };

  // Der Titel-Editor ordnet Tags über den Anzeigenamen zu, er muss je Typ
  // eindeutig sein (#1162). Leer heißt: es gilt der BGG-Name.
  const label = displayName.trim() || tag.name;
  const others = await prisma.tag.findMany({
    where: { type: tag.type, id: { not: id } },
    select: { type: true, name: true, displayName: true },
  });
  const taken = others.find(
    (other) => tagLabelKey(tagLabel(other)) === tagLabelKey(label),
  );
  if (taken) {
    return {
      error: `„${label}“ ist schon vergeben (BGG-Name: ${taken.name}).`,
    };
  }

  await prisma.tag.update({
    where: { id },
    data: { displayName: displayName.trim() || null },
  });
  revalidatePath("/ludothek");
  revalidatePath("/admin/bestand");
  revalidatePath("/admin/tags");
  return { success: true as const };
}
