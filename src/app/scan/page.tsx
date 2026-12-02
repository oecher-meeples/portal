import { PageHeading } from "@/components/ui/page-heading";
import { requireMember, hasPermissionInCurrentView } from "@/lib/auth/session";
import { ScanView } from "@/components/feature/scan/scan-view";
import {
  parseScannerMode,
  parseScannerTargetUnit,
} from "@/lib/ludothek/scanner-modes";

const MODES_DESCRIPTION =
  "Einzel-Scan: ein Spiel oder eine Einheit scannen und den passenden Vorgang wählen. Erhalten: Spiele nacheinander auf dich buchen. Übergeben: erst das Ziel scannen, dann die Spiele.";

export default async function ScanPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user } = await requireMember();
  const canManageGames = await hasPermissionInCurrentView(
    user.id,
    "games:manage",
  );
  // Nicht erlaubte/ungültige Modi fallen still auf den Einzel-Scan (#538).
  const params = await searchParams;
  const initialMode = parseScannerMode(params.modus, canManageGames);

  return (
    // #928: Der Seitenkopf steht im PageContainer von ScanView, bündig mit dem
    // Inhalt; #587: im Fokusmodus ausgeblendet (mehr Platz für die Kamera).
    <ScanView
      canManageGames={canManageGames}
      initialMode={initialMode}
      initialTargetUnitId={parseScannerTargetUnit(initialMode, params.ziel)}
      header={
        <PageHeading
          eyebrow="Kamera-Scan"
          title="Scanner"
          description={
            canManageGames
              ? `${MODES_DESCRIPTION} Kontrollieren / Kontrolle anfordern: Vollständigkeit prüfen.`
              : MODES_DESCRIPTION
          }
        />
      }
    />
  );
}
