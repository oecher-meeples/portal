import { PageHeading } from "@/components/ui/page-heading";
import { LinkedText } from "@/components/ui/linked-text";
import { Card, CardTitle } from "@/components/ui/card";
import { SHELF_CATEGORY_LABELS } from "@/lib/ludothek/shelf-category";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AssignKeeperDialog } from "@/components/feature/admin-einheiten/assign-keeper-dialog";
import { PageContainer } from "@/components/ui/page-container";
import { MeepleContact } from "@/components/widgets/contact/meeple-contact";
import {
  UnitActionsMenu,
  type MenuUnit,
  type UnitMenuContext,
} from "@/components/feature/admin-einheiten/unit-actions-menu";
import { STORAGE_UNIT_KIND_LABELS } from "@/lib/ludothek/unit-tree";
import type { UnitGame } from "@/lib/ludothek/unit-games";
import { UnitGameList } from "@/components/feature/admin-einheiten/unit-game-list";
import { UnitBulkMenu } from "@/components/feature/admin-einheiten/unit-bulk-menu";
import type { IdOption } from "@/components/ui/id-combobox";
import type { ProfilePictureVisibility, StorageUnitKind } from "@prisma/client";
import { UnitLockMarker } from "@/components/entities/unit-lock-marker";

export type UnitDetail = MenuUnit & {
  kind: StorageUnitKind;
  effectiveKeeperMeepleId: string | null;
  /** (#412) Verwahrer-Profilbild — Lagereinheiten-Verwaltung ist member-only,
   * Viewer ist daher immer "meeple". */
  keeperProfilePictureUrl: string | null;
  keeperProfilePictureVisibility: ProfilePictureVisibility;
  retired: boolean;
};

export type UnitMoveRow = {
  id: string;
  startedAt: string;
  endedAt: string | null;
  keeperName: string | null;
  locationNote: string | null;
  recordedByName: string;
};

export function UnitDetailView({
  unit,
  menuContext,
  games,
  targets,
  moves,
  isAdmin,
}: {
  unit: UnitDetail;
  menuContext: UnitMenuContext;
  /** Alle Exemplare in der Einheit, deinventarisierte eingeschlossen. */
  games: UnitGame[];
  /** Ziele, wohin sich ein Exemplar umlagern lässt. */
  targets: IdOption[];
  moves: UnitMoveRow[];
  isAdmin: boolean;
}) {
  const contents = games.filter((game) => !game.deinventorised);
  const deinventorised = games.filter((game) => game.deinventorised);

  return (
    <PageContainer className="gap-6">
      <PageHeading
        eyebrow={STORAGE_UNIT_KIND_LABELS[unit.kind]}
        title={unit.code}
        description={unit.retired ? "Stillgelegt" : undefined}
        action={
          isAdmin && !unit.retired ? (
            <UnitActionsMenu unit={unit} context={menuContext} />
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="gap-3 text-sm">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            <dt className="text-muted-foreground">Label</dt>
            <dd>{unit.label}</dd>
            <dt className="text-muted-foreground">Ortsangabe</dt>
            <dd>
              {unit.locationNote ? (
                <LinkedText text={unit.locationNote} />
              ) : (
                "—"
              )}
            </dd>
            <dt className="text-muted-foreground">Regal-Kategorie</dt>
            <dd>
              {unit.category ? SHELF_CATEGORY_LABELS[unit.category] : "Keine"}
            </dd>
            <dt className="text-muted-foreground">Umlagern</dt>
            <dd className="flex items-center gap-1.5">
              {unit.locked ? "gesperrt" : "möglich"}
              <UnitLockMarker locked={unit.locked} acceptsGames />
            </dd>
            <dt className="text-muted-foreground">Spiele aufnehmen</dt>
            <dd>{unit.acceptsGames ? "ja" : "nein"}</dd>
          </dl>
          <div className="flex items-center justify-between gap-2">
            <p className="text-muted-foreground flex items-center gap-1.5">
              Verwahrer:{" "}
              {unit.keeperName ? (
                <MeepleContact
                  name={unit.keeperName}
                  profilePictureUrl={unit.keeperProfilePictureUrl}
                  profilePictureVisibility={unit.keeperProfilePictureVisibility}
                  meepleId={unit.effectiveKeeperMeepleId ?? undefined}
                />
              ) : (
                "keiner"
              )}
              {unit.keeperInheritedFrom && (
                <span>(über {unit.keeperInheritedFrom})</span>
              )}
            </p>
            {!unit.retired && !unit.isEvent && !isAdmin && (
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
        </Card>

        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardTitle>Inhalt ({contents.length})</CardTitle>
            <UnitGameList games={contents} />
          </Card>
          {deinventorised.length > 0 && (
            <Card>
              <CardTitle>Deinventarisiert ({deinventorised.length})</CardTitle>
              <UnitGameList
                games={deinventorised}
                renderActions={(game) => (
                  <UnitBulkMenu
                    copyIds={[game.copyId]}
                    targets={targets}
                    canHandOut={false}
                    only={["relocate"]}
                    label={`Aktionen: ${game.title}`}
                  />
                )}
              />
            </Card>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Von</TableHead>
              <TableHead>Bis</TableHead>
              <TableHead>Verwahrer</TableHead>
              <TableHead>Ortsangabe</TableHead>
              <TableHead>Erfasst von</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {moves.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-muted-foreground text-center"
                >
                  Noch keine Bewegungshistorie.
                </TableCell>
              </TableRow>
            ) : (
              moves.map((move) => (
                <TableRow key={move.id}>
                  <TableCell>{move.startedAt}</TableCell>
                  <TableCell>{move.endedAt ?? "aktuell"}</TableCell>
                  <TableCell>{move.keeperName ?? "—"}</TableCell>
                  <TableCell>
                    {move.locationNote ? (
                      <LinkedText text={move.locationNote} />
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>{move.recordedByName}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </PageContainer>
  );
}
