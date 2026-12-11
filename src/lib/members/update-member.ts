import { prisma } from "@/lib/utils/prisma";
import {
  findMemberEmailConflict,
  syncLoginEmail,
} from "@/lib/members/member-email";

export type UpdateMemberInput = {
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  birthDate?: Date | null;
  birthPlace?: string | null;
  street?: string | null;
  postalCode?: string | null;
  city?: string | null;
  phone?: string | null;
  /** Vereinsbeitritt (Live-Review F1) — ohne Angabe bleibt der bestehende Wert erhalten. */
  joinedAt?: Date | null;
};

export type UpdateMemberResult = { error: string } | { success: true };

/** Personendaten-Bearbeitung durch die Mitgliederverwaltung (#343). Pflicht
 * ist nur, was die Datenbank verlangt — importierte Mitglieder mit Lücken
 * bleiben bearbeitbar (#1093); Neuanlage und Antrag prüfen weiter selbst. IBAN/Bankdaten bleiben ausgenommen (eigener Änderungsantrag-Flow, siehe
 * `pending-changes.ts`), ebenso Kündigungsstatus (eigene Dialoge). */
export async function updateMember(
  memberId: string,
  input: UpdateMemberInput,
): Promise<UpdateMemberResult> {
  const email = input.email.trim().toLowerCase();
  // #614: Ein Login braucht eine Adresse — sie zu leeren, ließe die alte als
  // Login-E-Mail zurück.
  if (!email) {
    const current = await prisma.member.findUnique({
      where: { id: memberId },
      select: { email: true, meeple: { select: { neonAuthUserId: true } } },
    });
    if (current?.email && current.meeple?.neonAuthUserId) {
      return {
        error:
          "Das Mitglied hat ein Login, die E-Mail-Adresse kann nicht geleert werden.",
      };
    }
  }

  if (email) {
    const conflict = await findMemberEmailConflict(memberId, email);
    if (conflict) return { error: conflict };
  }

  await prisma.$transaction(async (tx) => {
    await tx.member.update({
      where: { id: memberId },
      data: {
        email: email || null,
        firstName: input.firstName?.trim() || null,
        lastName: input.lastName?.trim() || null,
        birthDate: input.birthDate ?? null,
        birthPlace: input.birthPlace?.trim() || null,
        street: input.street?.trim() || null,
        postalCode: input.postalCode?.trim() || null,
        city: input.city?.trim() || null,
        phone: input.phone?.trim() || null,
        ...(input.joinedAt ? { joinedAt: input.joinedAt } : {}),
      },
    });
    // #614: eine Adresse pro Person — zieht die Login-E-Mail mit.
    await syncLoginEmail(tx, memberId, email || null);
  });

  return { success: true };
}
