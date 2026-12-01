import { prisma } from "@/lib/utils/prisma";
import {
  meepleEmail,
  toContactDialogMeeple,
  type ContactDialogMeeple,
} from "@/lib/members/contact";

/** Eine Person samt Kontaktdialog — „Gebucht von" und „Empfänger" in den
 * Listen des Spielewarts (#854, #859). `contact: null` heißt: nur Text. */
export type ContactPerson = {
  name: string;
  contact: ContactDialogMeeple | null;
};

/** Kontaktdaten der Meeples, nach den üblichen Sichtbarkeitsregeln für
 * Mitglieder. Anonymisierte Meeples bekommen keinen Dialog. */
export async function findContactPeople(
  meepleIds: string[],
): Promise<Map<string, ContactPerson>> {
  if (meepleIds.length === 0) return new Map();
  const meeples = await prisma.meeple.findMany({
    where: { id: { in: [...new Set(meepleIds)] } },
    select: {
      id: true,
      displayName: true,
      anonymizedAt: true,
      member: { select: { email: true, slug: true } },
      telegramHandle: true,
      signalHandle: true,
      discordHandle: true,
      address: true,
      shareAddress: true,
      profilePictureUrl: true,
      profilePictureVisibility: true,
    },
  });
  return new Map(
    meeples.map((meeple) => [
      meeple.id,
      {
        name: meeple.displayName,
        contact: meeple.anonymizedAt
          ? null
          : toContactDialogMeeple(
              { ...meeple, email: meepleEmail(meeple) },
              { kind: "meeple" },
            ),
      },
    ]),
  );
}
