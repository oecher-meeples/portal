import Link from "next/link";
import { PageHeading } from "@/components/ui/page-heading";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  CreateStorageUnitDialog,
  type ScannedUnitPrefill,
} from "@/components/feature/admin-einheiten/create-storage-unit-dialog";
import { BulkCreateUnitsDialog } from "@/components/feature/admin-einheiten/bulk-create-units-dialog";
import { PageContainer } from "@/components/ui/page-container";
import { UnitBrowser } from "@/components/feature/admin-einheiten/unit-browser";
import type { UnitMenuContext } from "@/components/feature/admin-einheiten/unit-actions-menu";
import type {
  ResignedHolderRow,
  UnitOverviewRow,
} from "@/lib/ludothek/unit-overview";
import type { UnitGame } from "@/lib/ludothek/unit-games";

export function AdminEinheitenView({
  units,
  games,
  menuContext,
  resignedHolders,
  isAdmin,
  scannedUnit,
}: {
  units: UnitOverviewRow[];
  games: UnitGame[];
  menuContext: UnitMenuContext;
  resignedHolders: ResignedHolderRow[];
  isAdmin: boolean;
  /** Gescanntes, unbekanntes Etikett (`?neu=box-0001`, #549) — öffnet den
   * Anlegen-Dialog mit festem Code. Nur für Admins gesetzt. */
  scannedUnit?: ScannedUnitPrefill;
}) {
  return (
    <PageContainer variant="wide" className="gap-6">
      <PageHeading
        eyebrow="Ludothek"
        title="Aufbewahrungseinheiten"
        description="Aufbewahrungseinheiten sind die Kartons/Regal mit QR-Codes, welche für die Einlagerung oder Events verwendet werden."
        action={
          isAdmin ? (
            <div className="flex flex-wrap gap-2">
              <BulkCreateUnitsDialog
                parentOptions={units
                  .filter((unit) => !unit.retired)
                  .map((unit) => ({
                    id: unit.id,
                    label: `${unit.label} (${unit.code})`,
                  }))}
              />
              <CreateStorageUnitDialog prefill={scannedUnit} />
            </div>
          ) : undefined
        }
      />

      {isAdmin && resignedHolders.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Bestände bei ausgetretenen Mitgliedern</CardTitle>
            <CardDescription>
              Rückholliste — diese Personen haben den Verein verlassen und haben
              noch Vereinsspiele oder -einheiten.
            </CardDescription>
          </CardHeader>
          <ul className="flex flex-col divide-y text-sm">
            {resignedHolders.map((holder) => (
              <li
                key={holder.meepleName}
                className="flex items-center justify-between py-2"
              >
                <span>{holder.meepleName}</span>
                <span className="text-muted-foreground">
                  {holder.gameCount} Spiele · {holder.unitCount} Einheiten
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <UnitBrowser
        units={units}
        games={games}
        isAdmin={isAdmin}
        menuContext={menuContext}
      />

      {isAdmin && (
        <Link
          href="/admin/einheiten/etiketten"
          className="link-brand w-fit text-sm"
        >
          Etiketten drucken →
        </Link>
      )}
    </PageContainer>
  );
}
