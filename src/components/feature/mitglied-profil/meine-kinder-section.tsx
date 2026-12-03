import { Card, CardTitle } from "@/components/ui/card";
import type { GuardianLinkOption } from "@/lib/members/guardians";
import { MeepleContact } from "@/components/widgets/contact/meeple-contact";

/** "Meine Kinder"-Sektion (#376) — nur auf der eigenen Profilseite
 * eingebunden (`mitglied-profil-view.tsx` rendert sie nur, wenn
 * `slug === eigener Slug`); für niemand sonst sichtbar, auch nicht auf dem
 * Kind-Profil selbst oder in der allgemeinen Mitgliederverwaltung. */
export function MeineKinderSection({
  guardianChildren,
}: {
  guardianChildren: (GuardianLinkOption & { slug: string })[];
}) {
  if (guardianChildren.length === 0) return null;

  return (
    <Card>
      <CardTitle>Meine Kinder</CardTitle>
      <ul className="flex flex-col gap-1.5 text-sm">
        {guardianChildren.map((child) => (
          <li key={child.id} className="flex items-center gap-1.5">
            {/* Ohne Meeple (MiniMeeple/JungMeeple ohne eigenen Login, #373)
             * kein Kontakt-Dialog, aber ein Profil unter `/profil/<slug>`
             * (Member existiert ohne Meeple, siehe ADR 0013). */}
            <MeepleContact
              name={child.displayName}
              profilePictureUrl={child.profilePictureUrl}
              profilePictureVisibility={child.profilePictureVisibility}
              meepleId={child.meepleId ?? undefined}
              href={child.meepleId ? undefined : `/profil/${child.slug}`}
            />
          </li>
        ))}
      </ul>
    </Card>
  );
}
