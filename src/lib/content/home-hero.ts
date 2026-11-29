import { prisma } from "@/lib/utils/prisma";
import { signedBlobUrlOrNull } from "@/lib/utils/blob-access";

const SINGLETON_ID = "singleton";

/** Präfix im Blob-Speicher für Bilder, die Admins für die Website pflegen. */
export const HOME_HERO_BLOB_PREFIX = "site";

/** Anzeige-URL des Willkommensbilds auf der Startseite (#704), `null` solange
 * keins hochgeladen wurde — dann zeigt die Startseite das Vereinslogo. */
export async function getHomeHeroImageUrl(): Promise<string | null> {
  const settings = await prisma.siteSettings.findUnique({
    where: { id: SINGLETON_ID },
    select: { heroImageKey: true },
  });
  return signedBlobUrlOrNull(settings?.heroImageKey);
}

/** Speichert das neue Bild und liefert den Key des bisherigen (zum Löschen
 * im Blob-Speicher durch den Aufrufer), `null` wenn es keins gab. */
export async function replaceHomeHeroImageKey(
  key: string | null,
): Promise<string | null> {
  const previous = await prisma.siteSettings.findUnique({
    where: { id: SINGLETON_ID },
    select: { heroImageKey: true },
  });
  await prisma.siteSettings.upsert({
    where: { id: SINGLETON_ID },
    update: { heroImageKey: key },
    create: { id: SINGLETON_ID, heroImageKey: key },
  });
  return previous?.heroImageKey ?? null;
}
