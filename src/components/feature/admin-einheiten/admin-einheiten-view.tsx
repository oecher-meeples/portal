import Link from "next/link";
import { PageHeading } from "@/components/ui/page-heading";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusPill } from "@/components/ui/status-pill";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CreateStorageUnitDialog,
  type ScannedUnitPrefill,
} from "@/components/feature/admin-einheiten/create-storage-unit-dialog";
import { AssignKeeperDialog } from "@/components/feature/admin-einheiten/assign-keeper-dialog";
import { PageContainer } from "@/components/ui/page-container";
import {
  UnitActionsMenu,
  type MenuUnit,
  type UnitMenuContext,
} from "@/components/feature/admin-einheiten/unit-actions-menu";

export type StorageUnitRow = MenuUnit & {
  kind: "BOX" | "SHELF";
  locationChain: string;
  retired: boolean;
};

export type ResignedHolderRow = {
  meepleName: string;
  gameCount: number;
  unitCount: number;
};

export function AdminEinheitenView({
  units,
  menuContext,
  resignedHolders,
  isAdmin,
  scannedUnit,
}: {
  units: StorageUnitRow[];
  menuContext: UnitMenuContext;
  resignedHolders: ResignedHolderRow[];
  isAdmin: boolean;
  /** Gescanntes, unbekanntes Etikett (`?neu=box-0001`, #549) — öffnet den
   * Anlegen-Dialog mit festem Code. Nur für Admins gesetzt. */
  scannedUnit?: ScannedUnitPrefill;
}) {
  return (
    <PageContainer className="gap-6">
      <PageHeading
        eyebrow="Ludothek"
        title="Aufbewahrungseinheiten"
        description="Aufbewahrungseinheiten sind die Kartons/Regal mit QR-Codes, welche für die Einlagerung oder Events verwendet werden."
        action={
          isAdmin ? (
            <CreateStorageUnitDialog prefill={scannedUnit} />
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

      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Code</TableHead>
              <TableHead>Art</TableHead>
              <TableHead>Label</TableHead>
              <TableHead>Standort-Kette</TableHead>
              <TableHead>Verwahrer</TableHead>
              <TableHead>Spiele</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {units.map((unit) => (
              <TableRow key={unit.id}>
                <TableCell className="font-mono">
                  <Link
                    href={`/admin/einheiten/${unit.id}`}
                    className="link-brand"
                  >
                    {unit.code}
                  </Link>
                </TableCell>
                <TableCell>
                  {unit.kind === "BOX" ? "Karton" : "Regal"}
                </TableCell>
                <TableCell>{unit.label}</TableCell>
                <TableCell className="text-muted-foreground">
                  {unit.locationChain}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {unit.keeperName ?? "—"}
                  {unit.keeperInheritedFrom && (
                    <span className="block text-xs">
                      über {unit.keeperInheritedFrom}
                    </span>
                  )}
                </TableCell>
                <TableCell>{unit.gameCount}</TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-3">
                    {unit.retired ? (
                      <StatusPill label="stillgelegt" tone="neutral" />
                    ) : isAdmin ? (
                      <UnitActionsMenu unit={unit} context={menuContext} />
                    ) : (
                      <AssignKeeperDialog
                        unitId={unit.id}
                        currentKeeperId={unit.keeperMeepleId}
                        currentKeeperName={unit.keeperName}
                        inheritedFrom={unit.keeperInheritedFrom}
                        isAdmin={false}
                        keeperOptions={menuContext.keeperOptions}
                        selfMeepleId={menuContext.selfMeepleId}
                      />
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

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
