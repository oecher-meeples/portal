import type { NewsletterCategory } from "@prisma/client";
import type { OpenHoldingsSummary } from "@/lib/members/open-holdings";
import { Card, CardTitle } from "@/components/ui/card";
import { EmailAddressSection } from "@/components/feature/mitglied-profil/email-address-section";
import { PasswordChangeSection } from "@/components/feature/mitglied-profil/password-change-section";
import { NewsletterPreferencePanel } from "@/components/widgets/profil-panels/newsletter-preference-panel";
import { DataExportPanel } from "@/components/widgets/profil-panels/data-export-panel";
import { DeletionRequestPanel } from "@/components/widgets/profil-panels/deletion-request-panel";

type SelfServiceData = {
  newsletterPreference: { enabled: boolean; categories: NewsletterCategory[] };
  openHoldings: OpenHoldingsSummary;
  openEmailChange: {
    newValue: string;
    requestedAt: Date;
    confirmedAt: Date | null;
  } | null;
  deletionRequestedAt: Date | null;
};

/** Selbstbedienungs-Karten der eigenen Profilseite (E-Mail, Passwort,
 * Newsletter, Datenschutz). Aus `mitglied-profil-view.tsx` ausgelagert
 * (400-Zeilen-Grenze); bleiben direkte Grid-Kinder (Fragment), damit
 * `md:last:col-span-full` der Datenschutz-Karte weiter greift. */
export function SelfServiceCards({
  email,
  data,
}: {
  email: string | null;
  data: SelfServiceData;
}) {
  return (
    <>
      <EmailAddressSection
        email={email}
        openChange={
          data.openEmailChange && {
            newEmail: data.openEmailChange.newValue,
            requestedAt: data.openEmailChange.requestedAt.toISOString(),
            confirmed: data.openEmailChange.confirmedAt !== null,
          }
        }
      />

      <PasswordChangeSection />

      {email && (
        <Card className="gap-4">
          <CardTitle>Newsletter</CardTitle>
          <NewsletterPreferencePanel
            initialEnabled={data.newsletterPreference.enabled}
            initialCategories={data.newsletterPreference.categories}
          />
        </Card>
      )}

      {/* Bewusst kein starrer `col-span-*` (im Gegensatz zu den
       * strukturierten Karten wie Stammdaten/Meeple-Daten mit fester
       * 2-Spalten-Feldtabelle) — nur Fließtext + 2 Buttons, keine
       * Struktur, die bei 1 Spalte Breite auseinanderfällt. Diese Karte
       * ist im DOM immer die letzte im Grid (letztes Kind des
       * `selfServiceData`-Fragments) — `md:last:col-span-full` nutzt
       * das: CSS Grid streckt ein Item nie von selbst auf leere
       * Nachbarspalten, nur `grid-column` legt die Breite fest, also
       * blieb die letzte Spalte neben ihr sonst einfach frei statt
       * gefüllt. */}
      <Card className="md:last:col-span-full">
        <CardTitle>Datenschutz</CardTitle>
        <DataExportPanel />
        <DeletionRequestPanel
          requestedAt={data.deletionRequestedAt}
          openHoldings={data.openHoldings}
        />
      </Card>
    </>
  );
}
