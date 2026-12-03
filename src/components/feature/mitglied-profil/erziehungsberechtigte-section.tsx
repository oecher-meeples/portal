import { Card, CardTitle } from "@/components/ui/card";
import type { GuardianLinkOption } from "@/lib/members/guardians";
import { MeepleContact } from "@/components/widgets/contact/meeple-contact";

/** Erziehungsberechtigten-Sektion auf dem Kind-Profil (#385, Gegenstück zu
 * `MeineKinderSection`) — sichtbar für Vorstand (`isAdmin`/`canManageMembers`)
 * und für die verknüpften Erziehungsberechtigten selbst
 * (`viewer.isGuardianOfTarget`), NICHT für das MiniMeeple/JungMeeple selbst:
 * `mitglied-profil-view.tsx` lädt die Daten dafür nur außerhalb von `isSelf`. */
export function ErziehungsberechtigteSection({
  guardians,
}: {
  guardians: (GuardianLinkOption & { slug: string })[];
}) {
  if (guardians.length === 0) return null;

  return (
    <Card>
      <CardTitle>Erziehungsberechtigte</CardTitle>
      <ul className="flex flex-col gap-1.5 text-sm">
        {guardians.map((guardian) => (
          <li key={guardian.id} className="flex items-center gap-1.5">
            {/* Ohne Meeple (Erziehungsberechtigte:r ohne eigenen Login) kein
             * Kontakt-Dialog, aber ein Profil unter `/profil/<slug>`. */}
            <MeepleContact
              name={guardian.displayName}
              profilePictureUrl={guardian.profilePictureUrl}
              profilePictureVisibility={guardian.profilePictureVisibility}
              meepleId={guardian.meepleId ?? undefined}
              href={guardian.meepleId ? undefined : `/profil/${guardian.slug}`}
            />
          </li>
        ))}
      </ul>
    </Card>
  );
}
