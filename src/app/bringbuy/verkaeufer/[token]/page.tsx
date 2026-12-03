import { PageContainer } from "@/components/ui/page-container";
import { PageHeading } from "@/components/ui/page-heading";

/** Bring & Buy ist in Entwicklung (#799): Ohne Session lässt sich
 * `admin:access` nicht prüfen, deshalb zeigt der Token-Link immer nur den
 * Hinweis — unabhängig von der Token-Gültigkeit. */
export default function ExternalSellerPage() {
  return (
    <PageContainer className="gap-6">
      <PageHeading
        eyebrow="Bring & Buy"
        title="Verkäufer:innen-Bereich"
        description="Dieser Bereich ist noch in Entwicklung und aktuell nicht verfügbar."
        inDevelopment
      />
    </PageContainer>
  );
}
